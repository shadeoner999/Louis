"use client";

import { useActionState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { IconRefresh, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ActionResult } from "@/lib/actions/result";
import {
  createDefaultMcpServer,
  deleteDefaultMcpServer,
  syncDefaultMcpServer,
} from "./actions-mcp";

type McpRow = {
  id: string;
  label: string;
  transport: "sse" | "http";
  url: string;
  toolsCount: number;
  lastSyncError: string | null;
};

export function DefaultMcpSection({ servers }: { servers: McpRow[] }) {
  const t = useTranslations("admin.defaults");
  const [, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState<
    ActionResult | null,
    FormData
  >(createDefaultMcpServer, null);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-xl tracking-tight">{t("mcp.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("mcp.help")}</p>
      </div>

      {servers.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {servers.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">{s.label}</span>
                  <Badge variant="secondary" className="shrink-0 uppercase">
                    {s.transport}
                  </Badge>
                  <Badge variant="secondary" className="shrink-0">
                    {t("mcp.toolsCount", { count: s.toolsCount })}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {s.url}
                </p>
                {s.lastSyncError && (
                  <p className="mt-0.5 truncate text-xs text-destructive">
                    {s.lastSyncError}
                  </p>
                )}
              </div>
              <button
                type="button"
                title={t("mcp.sync")}
                onClick={() =>
                  startTransition(() => syncDefaultMcpServer(s.id))
                }
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <IconRefresh className="size-4" />
              </button>
              <button
                type="button"
                title={t("mcp.delete")}
                onClick={() =>
                  startTransition(() => deleteDefaultMcpServer(s.id))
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
            <Label htmlFor="mcpLabel">{t("mcp.label")}</Label>
            <Input
              id="mcpLabel"
              name="label"
              required
              maxLength={80}
              placeholder={t("mcp.labelPlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcpTransport">{t("mcp.transport")}</Label>
            <select
              id="mcpTransport"
              name="transport"
              defaultValue="sse"
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="sse">SSE</option>
              <option value="http">HTTP (streamable)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mcpUrl">{t("mcp.url")}</Label>
          <Input
            id="mcpUrl"
            name="url"
            type="url"
            required
            placeholder="https://mcp.exemple.fr/sse"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mcpHeaders">{t("mcp.headers")}</Label>
          <textarea
            id="mcpHeaders"
            name="headers"
            rows={2}
            placeholder={'{"Authorization": "Bearer …"}'}
            className="w-full rounded-md border border-input bg-card px-3 py-2 font-mono text-xs shadow-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <p className="text-xs text-muted-foreground">{t("mcp.headersHelp")}</p>
        </div>

        {state?.ok === false && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        {state?.ok === true && (
          <Alert>
            <AlertDescription>{t("mcp.saved")}</AlertDescription>
          </Alert>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? t("mcp.testing") : t("mcp.add")}
          </Button>
        </div>
      </form>
    </section>
  );
}
