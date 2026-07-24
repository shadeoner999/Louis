"use server";

import type { ActionResult } from "@/lib/actions/result";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cabinetDefaultSkills } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";
import { SKILL_PRESETS } from "@/lib/skills/presets";

const DEFAULTS_PATH = "/admin/defaults";

const createSkillSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  triggerHint: z.string().trim().min(1).max(500),
  systemPrompt: z.string().trim().min(1).max(8000),
});

function deriveSkillSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

/** Importe une skill de la bibliothèque (SKILL_PRESETS) dans les défauts. */
export async function addDefaultSkillFromTemplate(
  presetSlug: string
): Promise<ActionResult> {
  await requireAdmin();
  const preset = SKILL_PRESETS.find((s) => s.slug === presetSlug);
  if (!preset) return { ok: false, error: "Modèle inconnu." };
  await db
    .insert(cabinetDefaultSkills)
    .values({
      slug: preset.slug,
      name: preset.name,
      description: preset.description,
      triggerHint: preset.triggerHint,
      systemPrompt: preset.systemPrompt,
    })
    .onConflictDoNothing({ target: cabinetDefaultSkills.slug });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

/** Crée une skill par défaut sur-mesure (rédigée par l'admin). */
export async function createDefaultSkill(
  data: z.infer<typeof createSkillSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = createSkillSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  const slug = deriveSkillSlug(parsed.data.name);
  if (!slug) return { ok: false, error: "Nom invalide." };

  try {
    await db.insert(cabinetDefaultSkills).values({
      slug,
      name: parsed.data.name,
      description: parsed.data.description,
      triggerHint: parsed.data.triggerHint,
      systemPrompt: parsed.data.systemPrompt,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur";
    if (msg.includes("cabinet_default_skills_slug_idx")) {
      return { ok: false, error: "Une skill par défaut avec ce nom existe déjà." };
    }
    return { ok: false, error: "Impossible d'enregistrer la skill." };
  }
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

export async function deleteDefaultSkill(id: string): Promise<void> {
  await requireAdmin();
  await db.delete(cabinetDefaultSkills).where(eq(cabinetDefaultSkills.id, id));
  revalidatePath(DEFAULTS_PATH);
}
