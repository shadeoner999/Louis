"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { PROVIDER_CATALOG, type ProviderType } from "@/lib/providers/catalog";
import { MODEL_CATALOG } from "@/lib/providers/models";
import { addDefaultModels, removeDefaultModel } from "./actions";

/**
 * Modèles par défaut — DÉRIVÉS des clés provider configurées. On ne propose
 * que les modèles des providers pour lesquels une clé cabinet existe : la clé
 * est la source, les modèles en découlent (cohérent avec le flux par-user
 * `settings/models/library`). Aucune clé → invite à en ajouter une.
 */
export function DefaultModelsSection({
  configuredTypes,
  enabledKeys,
}: {
  configuredTypes: ProviderType[];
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
          models: [
            { modelId: model.id, label: model.label, hint: model.hint ?? null },
          ],
        });
      }
    });
  }

  const types = configuredTypes.filter((p) => (MODEL_CATALOG[p]?.length ?? 0) > 0);

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg tracking-tight">
          {t("models.title")}
        </h2>
        <span className="text-xs text-muted-foreground">{t("models.help")}</span>
      </div>

      {types.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {t("models.needKey")}
        </p>
      ) : (
        <div className="rounded-xl border border-border bg-card/50 divide-y divide-border">
          {types.map((p) => (
            <div key={p} className="px-4 py-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm font-medium">
                  {PROVIDER_CATALOG[p].label}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-foreground/60 border border-border rounded-full px-1.5 py-0.5">
                  {PROVIDER_CATALOG[p].sovereignty.toUpperCase()}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MODEL_CATALOG[p].map((m) => {
                  const key = `${p}:${m.id}`;
                  const on = enabled.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggle(p, m)}
                      aria-pressed={on}
                      title={m.hint}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                        on
                          ? "border-primary/40 bg-primary/10 text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground hover:bg-accent/60"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
