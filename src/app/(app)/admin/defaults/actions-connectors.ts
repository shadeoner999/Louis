"use server";

import type { ActionResult } from "@/lib/actions/result";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cabinetDefaultConnectorKeys } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";
import { encrypt } from "@/lib/crypto";
import { recordAudit } from "@/lib/audit";
import {
  CONNECTOR_CATALOG,
  CONNECTOR_TYPES,
  type ConnectorType,
} from "@/lib/connectors/catalog";

const DEFAULTS_PATH = "/admin/defaults";

const connectorBaseSchema = z.object({
  type: z.enum(CONNECTOR_TYPES as [string, ...string[]]),
  label: z.string().trim().min(1).max(80),
});

/**
 * Ajoute un connecteur (Légifrance/Piste, Pappers) aux défauts du cabinet. Le
 * test des identifiants est par-utilisateur (dépend du userId) : ici on stocke
 * seulement, chaque compte pourra tester depuis /settings/connectors.
 */
export async function createDefaultConnectorKey(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const { userId: adminId } = await requireAdmin();

  const base = connectorBaseSchema.safeParse({
    type: formData.get("type"),
    label: formData.get("label"),
  });
  if (!base.success) return { ok: false, error: "Champs invalides." };

  const meta =
    CONNECTOR_CATALOG[base.data.type as keyof typeof CONNECTOR_CATALOG];
  const credentials: Record<string, string> = {};
  for (const field of meta.credentialFields) {
    const v = formData.get(field.name);
    if (typeof v !== "string" || (field.required && !v.trim())) {
      return { ok: false, error: `Champ requis : ${field.label}` };
    }
    credentials[field.name] = v.trim();
  }

  const blob = encrypt(JSON.stringify(credentials));
  try {
    await db.insert(cabinetDefaultConnectorKeys).values({
      type: base.data.type as ConnectorType,
      label: base.data.label,
      credentialsCiphertext: blob.ciphertext,
      credentialsIv: blob.iv,
      credentialsTag: blob.tag,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur";
    if (msg.includes("cabinet_default_connector_label_idx")) {
      return { ok: false, error: "Ce libellé est déjà utilisé." };
    }
    return { ok: false, error: "Impossible d'enregistrer le connecteur." };
  }

  await recordAudit({
    userId: adminId,
    action: "cabinet.default.connector.add",
    target: `${base.data.type}:${base.data.label}`,
  });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

export async function deleteDefaultConnectorKey(id: string): Promise<void> {
  const { userId: adminId } = await requireAdmin();
  const [target] = await db
    .select({
      type: cabinetDefaultConnectorKeys.type,
      label: cabinetDefaultConnectorKeys.label,
    })
    .from(cabinetDefaultConnectorKeys)
    .where(eq(cabinetDefaultConnectorKeys.id, id))
    .limit(1);
  await db
    .delete(cabinetDefaultConnectorKeys)
    .where(eq(cabinetDefaultConnectorKeys.id, id));
  if (target) {
    await recordAudit({
      userId: adminId,
      action: "cabinet.default.connector.delete",
      target: `${target.type}:${target.label}`,
    });
  }
  revalidatePath(DEFAULTS_PATH);
}
