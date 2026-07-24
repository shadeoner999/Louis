"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SKILL_PRESETS } from "@/lib/skills/presets";
import {
  addDefaultSkillFromTemplate,
  createDefaultSkill,
  deleteDefaultSkill,
} from "./actions-skills";

type SkillRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
};

export function DefaultSkillsSection({ skills }: { skills: SkillRow[] }) {
  const t = useTranslations("admin.defaults");
  const [, startTransition] = useTransition();
  const [showCustom, setShowCustom] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    triggerHint: "",
    systemPrompt: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();

  const existingSlugs = new Set(skills.map((s) => s.slug));

  function submitCustom() {
    setError(null);
    startSaving(async () => {
      const res = await createDefaultSkill(form);
      if (res.ok) {
        setForm({ name: "", description: "", triggerHint: "", systemPrompt: "" });
        setShowCustom(false);
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-xl tracking-tight">
          {t("skills.title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("skills.help")}</p>
      </div>

      {skills.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {skills.map((s) => (
            <li key={s.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <span className="font-medium">{s.name}</span>
                <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                  {s.description}
                </p>
              </div>
              <button
                type="button"
                title={t("skills.delete")}
                onClick={() =>
                  startTransition(() => deleteDefaultSkill(s.id))
                }
                className="mt-0.5 text-muted-foreground hover:text-destructive transition-colors"
              >
                <IconTrash className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          {t("skills.library")}
        </p>
        <div className="flex flex-wrap gap-2">
          {SKILL_PRESETS.map((p) => {
            const already = existingSlugs.has(p.slug);
            return (
              <button
                key={p.slug}
                type="button"
                disabled={already}
                title={p.description}
                onClick={() =>
                  startTransition(() => {
                    addDefaultSkillFromTemplate(p.slug);
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  already
                    ? "border-border text-muted-foreground/50 cursor-not-allowed"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-accent/60"
                }`}
              >
                {!already && <IconPlus className="size-3.5" />}
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      {showCustom ? (
        <div className="space-y-3 rounded-lg border border-border p-4">
          <div className="space-y-1.5">
            <Label htmlFor="skillName">{t("skills.name")}</Label>
            <Input
              id="skillName"
              value={form.name}
              maxLength={120}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="skillDesc">{t("skills.description")}</Label>
            <Input
              id="skillDesc"
              value={form.description}
              maxLength={500}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="skillTrigger">{t("skills.triggerHint")}</Label>
            <Input
              id="skillTrigger"
              value={form.triggerHint}
              maxLength={500}
              onChange={(e) =>
                setForm({ ...form, triggerHint: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="skillPrompt">{t("skills.systemPrompt")}</Label>
            <textarea
              id="skillPrompt"
              value={form.systemPrompt}
              rows={5}
              maxLength={8000}
              onChange={(e) =>
                setForm({ ...form, systemPrompt: e.target.value })
              }
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCustom(false)}
            >
              {t("skills.cancel")}
            </Button>
            <Button type="button" onClick={submitCustom} disabled={pending}>
              {pending ? t("skills.saving") : t("skills.create")}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowCustom(true)}
        >
          <IconPlus className="size-4" />
          {t("skills.addCustom")}
        </Button>
      )}
    </section>
  );
}
