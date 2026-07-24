"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ActionResult } from "@/lib/actions/result";
import {
  CONNECTOR_CATALOG,
  CONNECTOR_TYPES,
  type ConnectorType,
} from "@/lib/connectors/catalog";
import {
  createDefaultConnectorKey,
  deleteDefaultConnectorKey,
} from "./actions-connectors";

type ConnectorRow = {
  id: string;
  type: ConnectorType;
  label: string;
};

export function DefaultConnectorsSection({
  connectors,
}: {
  connectors: ConnectorRow[];
}) {
  const t = useTranslations("admin.defaults");
  const [type, setType] = useState<ConnectorType>("piste");
  const [, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState<
    ActionResult | null,
    FormData
  >(createDefaultConnectorKey, null);

  const meta = CONNECTOR_CATALOG[type];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-xl tracking-tight">
          {t("connectors.title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("connectors.help")}
        </p>
      </div>

      {connectors.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {connectors.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">{c.label}</span>
                  <Badge variant="secondary" className="shrink-0">
                    {CONNECTOR_CATALOG[c.type].label}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                title={t("connectors.delete")}
                onClick={() =>
                  startTransition(() => deleteDefaultConnectorKey(c.id))
                }
                className="text-muted-foreground hover:text-destructive transition-colors"
              >
                <IconTrash className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        action={formAction}
        className="space-y-3 rounded-lg border border-border p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="connectorType">{t("connectors.type")}</Label>
            <select
              id="connectorType"
              name="type"
              value={type}
              onChange={(e) => setType(e.target.value as ConnectorType)}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {CONNECTOR_TYPES.map((c) => (
                <option key={c} value={c}>
                  {CONNECTOR_CATALOG[c].label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="connectorLabel">{t("connectors.label")}</Label>
            <Input
              id="connectorLabel"
              name="label"
              required
              maxLength={80}
              placeholder={t("connectors.labelPlaceholder")}
            />
          </div>
        </div>

        {meta.credentialFields.map((field) => (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={`conn-${field.name}`}>{field.label}</Label>
            <Input
              id={`conn-${field.name}`}
              name={field.name}
              type={field.type}
              required={field.required}
              placeholder={field.placeholder}
              autoComplete="off"
            />
            {field.help && (
              <p className="text-xs text-muted-foreground">{field.help}</p>
            )}
          </div>
        ))}

        {state?.ok === false && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        {state?.ok === true && (
          <Alert>
            <AlertDescription>{t("connectors.saved")}</AlertDescription>
          </Alert>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? t("connectors.saving") : t("connectors.add")}
          </Button>
        </div>
      </form>
    </section>
  );
}
