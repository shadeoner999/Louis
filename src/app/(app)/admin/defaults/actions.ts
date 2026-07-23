"use server";

import type { ActionResult as BaseActionResult } from "@/lib/actions/result";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  cabinetDefaultProviderKeys,
  cabinetDefaultModels,
  cabinetDefaultOcr,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";
import { encrypt } from "@/lib/crypto";
import { assertSafeUrl, SsrfError } from "@/lib/net-guard";
import { PROVIDER_TYPES, type ProviderType } from "@/lib/providers/catalog";
import { testProvider } from "@/lib/providers/test";
import { recordAudit } from "@/lib/audit";
import { applyCabinetDefaults } from "@/lib/cabinet-defaults/apply";

export type ActionResult = BaseActionResult;

const DEFAULTS_PATH = "/admin/defaults";

// --- Clés provider par défaut ------------------------------------------------

const createKeySchema = z.object({
  type: z.enum(PROVIDER_TYPES as [string, ...string[]]),
  label: z.string().trim().min(1).max(80),
  apiKey: z.string().trim().min(1),
  baseUrl: z.url().optional().or(z.literal("")),
  force: z.literal("true").optional().or(z.literal("")),
});

export type CreateKeyResult =
  | { ok: true; testStatus: "ok" | "skipped" }
  | { ok: false; error: string; canForce?: boolean };

/**
 * Ajoute une clé provider aux défauts du cabinet. Même logique de test « avant
 * enregistrement » que le flux par-utilisateur : une clé refusée (401/403)
 * n'est jamais stockée. La première clai devient le défaut de son type.
 */
export async function createDefaultProviderKey(
  _prev: CreateKeyResult | null,
  formData: FormData
): Promise<CreateKeyResult> {
  const { userId: adminId } = await requireAdmin();

  const parsed = createKeySchema.safeParse({
    type: formData.get("type"),
    label: formData.get("label"),
    apiKey: formData.get("apiKey"),
    baseUrl: formData.get("baseUrl") ?? "",
    force: formData.get("force") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  const { type, label, apiKey } = parsed.data;
  const baseUrl = parsed.data.baseUrl || "";
  const force = parsed.data.force === "true";

  if (baseUrl) {
    try {
      assertSafeUrl(baseUrl);
    } catch (err) {
      if (err instanceof SsrfError) return { ok: false, error: err.message };
      throw err;
    }
  }

  const status = await testProvider(
    type as ProviderType,
    apiKey,
    baseUrl || null
  );
  if (status === "auth_error") {
    return {
      ok: false,
      error:
        "Le provider a refusé cette clé. Vérifiez qu'elle est complète et valide.",
    };
  }
  if (status === "network_error" && !force) {
    return {
      ok: false,
      error:
        "Impossible de joindre le provider pour vérifier la clé. Réessayez, ou enregistrez sans test.",
      canForce: true,
    };
  }

  const blob = encrypt(apiKey);

  // Première clé du cabinet → défaut d'office.
  const [existing] = await db
    .select({ id: cabinetDefaultProviderKeys.id })
    .from(cabinetDefaultProviderKeys)
    .limit(1);

  try {
    await db.insert(cabinetDefaultProviderKeys).values({
      type: type as ProviderType,
      label,
      apiKeyCiphertext: blob.ciphertext,
      apiKeyIv: blob.iv,
      apiKeyTag: blob.tag,
      baseUrl: baseUrl || null,
      isDefault: !existing,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur inconnue";
    if (msg.includes("cabinet_default_keys_label_idx")) {
      return { ok: false, error: "Ce libellé est déjà utilisé." };
    }
    return { ok: false, error: "Impossible d'enregistrer la clé." };
  }

  await recordAudit({
    userId: adminId,
    action: "cabinet.default.key.add",
    target: `${type}:${label}`,
  });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true, testStatus: status === "ok" ? "ok" : "skipped" };
}

export async function deleteDefaultProviderKey(id: string): Promise<void> {
  const { userId: adminId } = await requireAdmin();
  const [target] = await db
    .select({
      type: cabinetDefaultProviderKeys.type,
      label: cabinetDefaultProviderKeys.label,
    })
    .from(cabinetDefaultProviderKeys)
    .where(eq(cabinetDefaultProviderKeys.id, id))
    .limit(1);
  await db
    .delete(cabinetDefaultProviderKeys)
    .where(eq(cabinetDefaultProviderKeys.id, id));
  if (target) {
    await recordAudit({
      userId: adminId,
      action: "cabinet.default.key.delete",
      target: `${target.type}:${target.label}`,
    });
  }
  revalidatePath(DEFAULTS_PATH);
}

export async function setDefaultProviderKeyDefault(id: string): Promise<void> {
  await requireAdmin();
  const [target] = await db
    .select({ type: cabinetDefaultProviderKeys.type })
    .from(cabinetDefaultProviderKeys)
    .where(eq(cabinetDefaultProviderKeys.id, id))
    .limit(1);
  if (!target) return;
  await db.transaction(async (tx) => {
    await tx
      .update(cabinetDefaultProviderKeys)
      .set({ isDefault: false })
      .where(eq(cabinetDefaultProviderKeys.type, target.type));
    await tx
      .update(cabinetDefaultProviderKeys)
      .set({ isDefault: true })
      .where(eq(cabinetDefaultProviderKeys.id, id));
  });
  revalidatePath(DEFAULTS_PATH);
}

// --- Modèles par défaut ------------------------------------------------------

const modelsSchema = z.object({
  providerType: z.string().min(1).max(50),
  models: z
    .array(
      z.object({
        modelId: z.string().min(1).max(200),
        label: z.string().min(1).max(200),
        hint: z.string().max(500).nullable().optional(),
      })
    )
    .max(500),
});

export async function addDefaultModels(
  payload: z.infer<typeof modelsSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = modelsSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  for (const m of parsed.data.models) {
    await db
      .insert(cabinetDefaultModels)
      .values({
        providerType: parsed.data.providerType,
        modelId: m.modelId,
        label: m.label,
        hint: m.hint ?? null,
      })
      .onConflictDoNothing({
        target: [
          cabinetDefaultModels.providerType,
          cabinetDefaultModels.modelId,
        ],
      });
  }
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

export async function removeDefaultModel(payload: {
  providerType: string;
  modelId: string;
}): Promise<ActionResult> {
  await requireAdmin();
  await db
    .delete(cabinetDefaultModels)
    .where(
      and(
        eq(cabinetDefaultModels.providerType, payload.providerType),
        eq(cabinetDefaultModels.modelId, payload.modelId)
      )
    );
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

// --- OCR par défaut ----------------------------------------------------------

const ocrSchema = z.object({
  mode: z.enum(["auto", "mistral", "vision", "tesseract"]),
  providerType: z.string().max(50).nullable().optional(),
  modelId: z.string().max(200).nullable().optional(),
});

export async function setDefaultOcr(
  payload: z.infer<typeof ocrSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = ocrSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  const { mode } = parsed.data;
  const providerType = mode === "vision" ? parsed.data.providerType ?? null : null;
  const modelId = mode === "vision" ? parsed.data.modelId ?? null : null;
  if (mode === "vision" && (!providerType || !modelId)) {
    return {
      ok: false,
      error: "Le mode vision requiert un provider et un modèle.",
    };
  }

  await db
    .insert(cabinetDefaultOcr)
    .values({ id: 1, mode, providerType, modelId, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: cabinetDefaultOcr.id,
      set: { mode, providerType, modelId, updatedAt: new Date() },
    });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

// --- Push vers les utilisateurs ---------------------------------------------

const applySchema = z.object({
  scope: z.enum(["all", "selected"]),
  userIds: z.array(z.uuid()).max(1000).optional(),
});

export type ApplyResult =
  | { ok: true; users: number }
  | { ok: false; error: string };

/**
 * Ré-applique les défauts du cabinet à des comptes EXISTANTS — action admin
 * explicite (jamais de synchro automatique). Idempotent : n'écrase pas les
 * personnalisations des utilisateurs (cf. applyCabinetDefaults).
 */
export async function applyDefaultsToUsers(
  payload: z.infer<typeof applySchema>
): Promise<ApplyResult> {
  const { userId: adminId } = await requireAdmin();
  const parsed = applySchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "Sélection invalide." };

  let targets: { id: string }[];
  if (parsed.data.scope === "all") {
    targets = await db.select({ id: users.id }).from(users);
  } else {
    const ids = parsed.data.userIds ?? [];
    if (ids.length === 0)
      return { ok: false, error: "Aucun utilisateur sélectionné." };
    targets = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.id, ids));
  }

  for (const u of targets) {
    await applyCabinetDefaults(u.id);
  }

  await recordAudit({
    userId: adminId,
    action: "cabinet.default.push",
    target: parsed.data.scope,
    meta: { users: targets.length },
  });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true, users: targets.length };
}
