"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PROVIDER_CATALOG, type ProviderType } from "@/lib/providers/catalog";
import { setDefaultChatModel, clearDefaultChatModel } from "./actions-chat-model";

type ModelOption = {
  providerType: string;
  modelId: string;
  label: string;
  isDefaultChat: boolean;
};

export function DefaultChatModelSection({
  models,
}: {
  models: ModelOption[];
}) {
  const t = useTranslations("admin.defaults");
  const current = models.find((m) => m.isDefaultChat) ?? null;
  const [selected, setSelected] = useState<string>(
    current ? `${current.providerType}:${current.modelId}` : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      if (!selected) {
        await clearDefaultChatModel();
        setSaved(true);
        return;
      }
      const [providerType, ...rest] = selected.split(":");
      const res = await setDefaultChatModel({
        providerType,
        modelId: rest.join(":"),
      });
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card/50 p-4 space-y-3">
      <div>
        <h2 className="font-heading text-lg tracking-tight">
          {t("defaultChat.title")}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("defaultChat.help")}
        </p>
      </div>

      {models.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {t("defaultChat.empty")}
        </p>
      ) : (
        <div className="space-y-3">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">{t("defaultChat.none")}</option>
            {models.map((m) => (
              <option
                key={`${m.providerType}:${m.modelId}`}
                value={`${m.providerType}:${m.modelId}`}
              >
                {PROVIDER_CATALOG[m.providerType as ProviderType]?.label ??
                  m.providerType}{" "}
                — {m.label}
              </option>
            ))}
          </select>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {saved && (
            <Alert>
              <AlertDescription>{t("defaultChat.saved")}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button type="button" onClick={save} disabled={pending}>
              {pending ? t("defaultChat.saving") : t("defaultChat.save")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
