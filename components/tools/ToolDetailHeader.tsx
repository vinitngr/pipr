"use client";

import { ArrowLeft, Pencil, ShieldCheck } from "lucide-react";
import { Icon } from "@/lib/icons";
import { LinkButton } from "@/components/ui/link-button";
import { StarButton } from "@/components/tools/StarButton";
import { useI18n } from "@/lib/i18n";

/**
 * Client header for the tool detail page. The page itself is a server
 * component, so the translatable strings and the star button live here.
 */
export function ToolDetailHeader({
  id,
  name,
  description,
  icon,
  kind,
  inputCount,
  outputLabel,
}: {
  id: string;
  name: string;
  description: string;
  icon: string;
  kind: "tool" | "workflow";
  inputCount: number;
  outputLabel: string | null;
}) {
  const { t, tToolName, tToolDesc, tLabel } = useI18n();
  const label = outputLabel ? tLabel(outputLabel) : null;

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3">
        <LinkButton
          variant="ghost"
          size="icon-sm"
          href="/tools"
          aria-label={t("tools.backToAll")}
        >
          <ArrowLeft className="size-4" />
        </LinkButton>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <Icon name={icon} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-semibold tracking-tight">
              {tToolName(id, name)}
            </h1>
            {label ? (
              <span className="hidden rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-flex">
                {inputCount > 0
                  ? t("tools.outputBadge", { type: label })
                  : label}
              </span>
            ) : null}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {tToolDesc(id, description)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-[11px] font-medium text-teal-700 dark:text-teal-300 md:inline-flex">
            <ShieldCheck className="size-3" />
            {t("tools.privateLocal")}
          </span>
          <StarButton kind={kind} refId={id} />
          <LinkButton
            variant="outline"
            size="sm"
            href={`/workflows/new/edit?tool=${encodeURIComponent(id)}`}
          >
            <Pencil className="size-3.5" />
            {t("tools.useInWorkflow")}
          </LinkButton>
        </div>
      </div>
    </header>
  );
}
