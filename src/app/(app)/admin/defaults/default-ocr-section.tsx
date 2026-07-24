"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PROVIDER_CATALOG, type ProviderType } from "@/lib/providers/catalog";
import { setDefaultOcr } from "./actions";

type OcrMode = "auto" | "mistral" | "vision" | "tesseract";

export function DefaultOcrSection({
  ocr,
  providerTypes,
}: {
  ocr: { mode: string; providerType: string | null; modelId: string | null } | null;
  providerTypes: ProviderType[];
}) {
  const t = useTranslations("admin.defaults");
  const [mode, setMode] = useState<OcrMode>((ocr?.mode as OcrMode) ?? "auto");
  const [providerType, setProviderType] = useState<string>(
    ocr?.providerType ?? providerTypes[0] ?? ""
  );
  const [modelId, setModelId] = useState<string>(ocr?.modelId ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const modes: { value: OcrMode; label: string; desc: string }[] = [
    { value: "auto", label: t("ocr.autoLabel"), desc: t("ocr.autoDesc") },
    { value: "mistral", label: t("ocr.mistralLabel"), desc: t("ocr.mistralDesc") },
    { value: "vision", label: t("ocr.visionLabel"), desc: t("ocr.visionDesc") },
    { value: "tesseract", label: t("ocr.tesseractLabel"), desc: t("ocr.tesseractDesc") },
  ];

  function save() {
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const res = await setDefaultOcr({
        mode,
        providerType: mode === "vision" ? providerType : null,
        modelId: mode === "vision" ? modelId : null,
      });
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card/50 p-4 space-y-3">
      <div>
        <h2 className="font-heading text-lg tracking-tight">{t("ocr.title")}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t("ocr.help")}</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {modes.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => setMode(m.value)}
            aria-pressed={mode === m.value}
            className={`rounded-lg border p-3 text-left transition-colors ${
              mode === m.value
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-accent/60"
            }`}
          >
            <span className="block text-sm font-medium">{m.label}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {m.desc}
            </span>
          </button>
        ))}
      </div>

      {mode === "vision" && (
        <div className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ocrProvider">{t("ocr.provider")}</Label>
            <select
              id="ocrProvider"
              value={providerType}
              onChange={(e) => setProviderType(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {providerTypes.length === 0 && (
                <option value="">{t("ocr.noProvider")}</option>
              )}
              {providerTypes.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_CATALOG[p].label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ocrModel">{t("ocr.model")}</Label>
            <Input
              id="ocrModel"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              placeholder="pixtral-large-latest"
            />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            {t("ocr.visionNote")}
          </p>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {saved && (
        <Alert>
          <AlertDescription>{t("ocr.saved")}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? t("ocr.saving") : t("ocr.save")}
        </Button>
      </div>
    </section>
  );
}
