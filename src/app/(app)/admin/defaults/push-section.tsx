"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { applyDefaultsToUsers } from "./actions";

type UserRow = { id: string; name: string; email: string };

export function PushSection({ users }: { users: UserRow[] }) {
  const t = useTranslations("admin.defaults");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function push(scope: "all" | "selected") {
    setResult(null);
    setError(null);
    startTransition(async () => {
      const res = await applyDefaultsToUsers({
        scope,
        userIds: scope === "selected" ? [...selected] : undefined,
      });
      if (res.ok) setResult(t("push.done", { count: res.users }));
      else setError(res.error);
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card/50 p-4 space-y-3">
      <div>
        <h2 className="font-heading text-lg tracking-tight">{t("push.title")}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t("push.help")}</p>
      </div>

      {users.length > 0 && (
        <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background">
          {users.map((u) => (
            <li key={u.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-accent/40">
                <Checkbox
                  checked={selected.has(u.id)}
                  onCheckedChange={() => toggle(u.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {u.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {u.email}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {result && (
        <Alert>
          <AlertDescription>{result}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending || selected.size === 0}
          onClick={() => push("selected")}
        >
          {t("push.applySelected", { count: selected.size })}
        </Button>
        <Button type="button" disabled={pending} onClick={() => push("all")}>
          {pending ? t("push.applying") : t("push.applyAll")}
        </Button>
      </div>
    </section>
  );
}
