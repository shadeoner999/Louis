"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { IconStar, IconStarFilled, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  PROVIDER_CATALOG,
  PROVIDER_TYPES,
  SOVEREIGNTY_LABEL,
  type ProviderType,
} from "@/lib/providers/catalog";
import {
  createDefaultProviderKey,
  deleteDefaultProviderKey,
  setDefaultProviderKeyDefault,
  type CreateKeyResult,
} from "./actions";

type KeyRow = {
  id: string;
  type: ProviderType;
  label: string;
  baseUrl: string | null;
  isDefault: boolean;
};

export function DefaultKeysSection({ keys }: { keys: KeyRow[] }) {
  const t = useTranslations("admin.defaults");
  const [type, setType] = useState<ProviderType>("mistral");
  const [state, formAction, pending] = useActionState<
    CreateKeyResult | null,
    FormData
  >(createDefaultProviderKey, null);

  const meta = PROVIDER_CATALOG[type];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-heading text-lg tracking-tight">
          {t("keys.title")}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t("keys.help")}</p>
      </div>

      {keys.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card/50">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">{k.label}</span>
                  <Badge variant="secondary" className="shrink-0">
                    {PROVIDER_CATALOG[k.type].label}
                  </Badge>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {SOVEREIGNTY_LABEL[PROVIDER_CATALOG[k.type].sovereignty]}
                  </span>
                  {k.isDefault && (
                    <Badge className="shrink-0">{t("keys.defaultBadge")}</Badge>
                  )}
                </div>
                {k.baseUrl && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {k.baseUrl}
                  </p>
                )}
              </div>
              <button
                type="button"
                title={t("keys.setDefault")}
                onClick={() => setDefaultProviderKeyDefault(k.id)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {k.isDefault ? (
                  <IconStarFilled className="size-4" />
                ) : (
                  <IconStar className="size-4" />
                )}
              </button>
              <button
                type="button"
                title={t("keys.delete")}
                onClick={() => deleteDefaultProviderKey(k.id)}
                className="text-muted-foreground hover:text-destructive transition-colors"
              >
                <IconTrash className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form action={formAction} className="space-y-3 rounded-xl border border-border bg-card/50 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="type">{t("keys.provider")}</Label>
            <select
              id="type"
              name="type"
              value={type}
              onChange={(e) => setType(e.target.value as ProviderType)}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {PROVIDER_TYPES.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_CATALOG[p].label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="label">{t("keys.label")}</Label>
            <Input id="label" name="label" required maxLength={80} placeholder={t("keys.labelPlaceholder")} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="apiKey">{t("keys.apiKey")}</Label>
          <Input id="apiKey" name="apiKey" type="password" required placeholder="sk-…" autoComplete="off" />
        </div>

        {meta.requiresBaseUrl && (
          <div className="space-y-1.5">
            <Label htmlFor="baseUrl">{t("keys.baseUrl")}</Label>
            <Input id="baseUrl" name="baseUrl" placeholder={meta.baseUrlPlaceholder} />
            {meta.baseUrlHelp && (
              <p className="text-xs text-muted-foreground">{meta.baseUrlHelp}</p>
            )}
          </div>
        )}

        {state?.ok === false && (
          <Alert variant="destructive">
            <AlertDescription className="space-y-2">
              <span>{state.error}</span>
              {state.canForce && (
                <Button
                  type="submit"
                  name="force"
                  value="true"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                >
                  {t("keys.saveWithoutTest")}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
        {state?.ok === true && (
          <Alert>
            <AlertDescription>
              {state.testStatus === "ok" ? t("keys.savedTested") : t("keys.saved")}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? t("keys.testing") : t("keys.add")}
          </Button>
        </div>
      </form>
    </section>
  );
}
