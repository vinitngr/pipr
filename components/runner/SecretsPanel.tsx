"use client";

import { useState } from "react";
import { Check, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSecrets } from "@/lib/hooks/useSecrets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface RequiredSecret {
  name: string;
  label?: string;
  help?: string;
}

/**
 * Collects the secrets a workflow needs. Values are written to this browser's
 * localStorage only — they are never part of the workflow JSON.
 */
export function SecretsPanel({ secrets }: { secrets: RequiredSecret[] }) {
  const { t } = useI18n();
  const { has, set, remove, ready } = useSecrets();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  if (!secrets.length) return null;

  const save = (name: string) => {
    const value = (drafts[name] ?? "").trim();
    if (!value) return;
    set(name, value);
    setDrafts((prev) => ({ ...prev, [name]: "" }));
    toast.success(t("runner.savedSecret", { name }));
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
        <KeyRound className="size-3.5 text-muted-foreground" />
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {t("runner.secrets")}
        </h3>
        <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          {t("runner.required", { count: secrets.length })}
        </span>
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          {t("runner.localOnly")}
        </span>
      </header>

      <p className="border-b border-border/70 bg-muted/20 px-4 py-2 text-[11px] leading-4 text-muted-foreground">
        {t("runner.secretsDesc")}
      </p>

      <ul className="divide-y divide-border/70">
        {secrets.map((secret) => {
          const stored = ready && has(secret.name);
          const draft = drafts[secret.name] ?? "";
          return (
            <li key={secret.name} className="px-4 py-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium">{secret.name}</span>
                {secret.label ? (
                  <span className="text-[11px] text-muted-foreground">
                    {secret.label}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "ml-auto inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]",
                    stored
                      ? "border-success/30 bg-success/10 text-success"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  )}
                >
                  {stored ? <Check className="size-3" /> : null}
                  {stored ? t("runner.secretSet") : t("runner.secretNeeded")}
                </span>
              </div>
              {secret.help ? (
                <p className="mb-2 text-[11px] leading-4 text-muted-foreground">
                  {secret.help}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-1.5">
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    stored ? t("runner.secretReplace") : t("runner.secretPaste")
                  }
                  value={draft}
                  onChange={(event) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [secret.name]: event.target.value,
                    }))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") save(secret.name);
                  }}
                  className="h-9 min-w-40 flex-1 font-mono text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => save(secret.name)}
                  disabled={!draft.trim()}
                >
                  {t("runner.save")}
                </Button>
                {stored ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      remove(secret.name);
                      toast.success(t("runner.removedSecret", { name: secret.name }));
                    }}
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
