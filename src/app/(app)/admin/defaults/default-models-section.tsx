"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { PROVIDER_CATALOG, type ProviderType } from "@/lib/providers/catalog";
import { MODEL_CATALOG } from "@/lib/providers/models";
import { addDefaultModels, removeDefaultModel } from "./actions";

export function DefaultModelsSection({
  enabledKeys,
}: {
  enabledKeys: string[];
}) {
  const t = useTranslations("admin.defaults");
  const [enabled, setEnabled] = useState<Set<string>>(new Set(enabledKeys));
  const [, startTransition] = useTransition();

  function toggle(
    providerType: ProviderType,
    model: { id: string; label: string; hint?: string }
  ) {
    const key = `${providerType}:${model.id}`;
    const next = new Set(enabled);
    const isOn = next.has(key);
    if (isOn) next.delete(key);
    else next.add(key);
    setEnabled(next); // optimiste
    startTransition(async () => {
      if (isOn) {
        await removeDefaultModel({ providerType, modelId: model.id });
      } else {
        await addDefaultModels({
          providerType,
          models: [{ modelId: model.id, label: model.label, hint: model.hint ?? null }],
        });
      }
    });
  }

  const providers = Object.keys(MODEL_CATALOG) as ProviderType[];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-xl tracking-tight">
          {t("models.title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("models.help")}</p>
      </div>

      <div className="space-y-5">
        {providers.map((p) => {
          const models = MODEL_CATALOG[p];
          if (models.length === 0) return null;
          return (
            <div key={p} className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                {PROVIDER_CATALOG[p].label}
              </p>
              <div className="flex flex-wrap gap-2">
                {models.map((m) => {
                  const key = `${p}:${m.id}`;
                  const on = enabled.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggle(p, m)}
                      aria-pressed={on}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                        on
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground hover:bg-accent/60"
                      }`}
                    >
                      {m.label}
                      {m.hint && (
                        <Badge variant="secondary" className="text-[10px]">
                          {m.hint}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
