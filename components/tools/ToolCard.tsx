"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "@/lib/icons";
import { getManifest, listManifests } from "@/lib/tools/registry";
import { CATEGORY_LABEL } from "@/lib/tools/categories";
import { manifestHref, manifestPorts } from "@/lib/tools/display";
import { portTypeLabel } from "@/lib/utils/ports";
import { StarButton } from "./StarButton";
import { portDot } from "@/lib/theme/port-colors";
import { useI18n } from "@/lib/i18n";

const CATEGORY_ACCENT: Record<
  string,
  { icon: string; badge: string; cardHover: string }
> = {
  pdf: {
    icon: "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    badge: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    cardHover: "hover:border-rose-500/35",
  },
  generators: {
    icon: "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    badge: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    cardHover: "hover:border-amber-500/40",
  },
  text: {
    icon: "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    badge: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    cardHover: "hover:border-sky-500/35",
  },
  files: {
    icon: "border-teal-500/25 bg-teal-500/10 text-teal-600 dark:text-teal-400",
    badge: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
    cardHover: "hover:border-teal-500/35",
  },
  workflow: {
    icon: "border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400",
    badge: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
    cardHover: "hover:border-violet-500/35",
  },
};

const DEFAULT_ACCENT = {
  icon: "border-border bg-muted text-foreground",
  badge: "bg-muted text-muted-foreground",
  cardHover: "hover:border-foreground/25",
};

export function ToolCard({
  id,
  compact = false,
}: {
  id: string;
  compact?: boolean;
}) {
  const { t, tToolName, tToolDesc, tCategory, tLabel } = useI18n();
  const manifest = useMemo(() => getManifest(id), [id]);
  if (!manifest) return null;
  const ports = manifestPorts(manifest);
  const visibleInputs = ports.inputs.filter((port) => !port.isParam);
  const outputType = ports.outputs[0]?.type ?? "any";
  const accentKey = manifest.kind === "workflow" ? "workflow" : manifest.category;
  const accent = CATEGORY_ACCENT[accentKey] ?? DEFAULT_ACCENT;
  const categoryLabel =
    manifest.kind === "workflow"
      ? tCategory("workflow", "Workflow")
      : tCategory(manifest.category, CATEGORY_LABEL[manifest.category] ?? manifest.category);
  const displayName = tToolName(manifest.id, manifest.name);
  const displayDesc = tToolDesc(manifest.id, manifest.description);

  return (
    <Link
      href={manifestHref(manifest)}
      className={cn(
        "group relative flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_rgb(0_0_0/0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        accent.cardHover,
        compact && "gap-3 p-4"
      )}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
            compact ? "size-10" : "size-11",
            accent.icon
          )}
        >
          <Icon name={manifest.icon} className={compact ? "size-4" : "size-5"} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-[15px] font-semibold tracking-tight">
              {displayName}
            </h3>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide",
                accent.badge
              )}
            >
              {manifest.kind === "workflow" ? t("common.flow") : categoryLabel}
            </span>
          </div>
          <p
            className={cn(
              "mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground",
              compact ? "line-clamp-2" : "line-clamp-3"
            )}
          >
            {displayDesc}
          </p>
        </div>
        <StarButton
          kind={manifest.kind === "workflow" ? "workflow" : "tool"}
          refId={manifest.id}
          className="-mr-1.5 -mt-1 shrink-0"
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleInputs.slice(0, 2).map((port) => (
            <span
              key={port.key}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[11px] font-medium leading-4"
            >
              <span className={`size-2 rounded-full ${portDot(port.type)}`} />
              <span className="text-foreground/80">{tLabel(port.label)}</span>
            </span>
          ))}
          {visibleInputs.length > 2 ? (
            <span className="text-[11px] text-muted-foreground">
              +{visibleInputs.length - 2}
            </span>
          ) : null}
          {visibleInputs.length ? (
            <span className="text-xs text-muted-foreground">→</span>
          ) : null}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[11px] font-medium leading-4">
            <span className={`size-2 rounded-full ${portDot(outputType)}`} />
            <span className="text-foreground/80">{portTypeLabel(outputType)}</span>
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          {t("common.open")}
          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

export function ToolGrid({
  ids,
  compact = false,
  className,
}: {
  ids: string[];
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
        className
      )}
    >
      {ids.map((id) => (
        <ToolCard key={id} id={id} compact={compact} />
      ))}
    </div>
  );
}

export function manifestIds(filter?: {
  kind?: "core" | "workflow";
  category?: string;
  excludeBuiltin?: boolean;
}): string[] {
  void filter;
  return listManifests().map((m) => m.id);
}
