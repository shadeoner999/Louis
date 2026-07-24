"use server";

import type { ActionResult } from "@/lib/actions/result";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cabinetDefaultModels } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";

const DEFAULTS_PATH = "/admin/defaults";

const defaultChatSchema = z.object({
  providerType: z.string().min(1).max(50),
  modelId: z.string().min(1).max(200),
});

/**
 * Désigne le modèle de chat par défaut du cabinet parmi les modèles déjà
 * activés (`cabinet_default_models`). Au plus un `isDefaultChat=true`.
 */
export async function setDefaultChatModel(
  payload: z.infer<typeof defaultChatSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = defaultChatSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  const [model] = await db
    .select({ id: cabinetDefaultModels.id })
    .from(cabinetDefaultModels)
    .where(
      and(
        eq(cabinetDefaultModels.providerType, parsed.data.providerType),
        eq(cabinetDefaultModels.modelId, parsed.data.modelId)
      )
    )
    .limit(1);
  if (!model) {
    return {
      ok: false,
      error: "Ce modèle doit d'abord être activé dans les modèles par défaut.",
    };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(cabinetDefaultModels)
      .set({ isDefaultChat: false })
      .where(eq(cabinetDefaultModels.isDefaultChat, true));
    await tx
      .update(cabinetDefaultModels)
      .set({ isDefaultChat: true })
      .where(eq(cabinetDefaultModels.id, model.id));
  });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

export async function clearDefaultChatModel(): Promise<ActionResult> {
  await requireAdmin();
  await db
    .update(cabinetDefaultModels)
    .set({ isDefaultChat: false })
    .where(eq(cabinetDefaultModels.isDefaultChat, true));
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}
