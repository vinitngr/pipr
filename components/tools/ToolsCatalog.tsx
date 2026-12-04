"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Star } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { listManifests } from "@/lib/tools/registry";
import { CATEGORIES, partitionCategoryTools } from "@/lib/tools/categories";
import type { ToolManifest } from "@/lib/tools/types";
import { ToolGrid } from "@/components/tools/ToolCard";
import { ToolSearch } from "@/components/tools/ToolSearch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { SquarePen } from "lucide-react";

/** Static card for the visual PDF editor, pinned atop its category group. */
function EditorBanner({ categoryId }: { categoryId: string }) {
  const { t } = useI18n();
  if (categoryId !== "pdf") return null;
  return (
    <Link
      href="/pdf-editor"
      className="group relative flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_rgb(0_0_0/0.12)] hover:border-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 transition-transform duration-200 group-hover:scale-105 dark:text-rose-400 size-11">
          <SquarePen className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-[15px] font-semibold tracking-tight">
              {t("tools.editorName")}
            </h3>
            <span className="shrink-0 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-rose-700 dark:text-rose-300">
              {t("tools.editorBadge")}
            </span>
          </div>
          <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-muted-foreground">
            {t("tools.editorDesc")}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[11px] font-medium leading-4">
            {t("tools.editorTags")}
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          {t("common.open")}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

export function ToolsCatalog() {
  const { t, tCategory } = useI18n();
  const { workflows } = useWorkflows();
  const { isSaved } = useSavedContext();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [starredOnly, setStarredOnly] = useState(false);

  const manifests = useMemo(() => {
    void workflows;
    return listManifests().sort((a, b) => a.name.localeCompare(b.name));
  }, [workflows]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return manifests.filter((manifest) => {
      if (category !== "all" && manifest.category !== category) return false;
      if (starredOnly) {
        const kind = manifest.kind === "workflow" ? "workflow" : "tool";
        if (!isSaved(kind, manifest.id)) return false;
      }
      if (!needle) return true;
      return [
        manifest.name,
        manifest.description,
        manifest.category,
        ...(manifest.keywords ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [manifests, query, category, starredOnly, isSaved]);

  const groups = useMemo(() => {
    if (category !== "all" || query.trim() || starredOnly) return null;
    const map = new Map<string, ToolManifest[]>();
    for (const manifest of filtered) {
      const key = manifest.category;
      const list = map.get(key) ?? [];
      list.push(manifest);
      map.set(key, list);
    }
    return [...map.entries()].sort(
      (a, b) =>
        (CATEGORIES.find((c) => c.id === a[0])?.order ?? 99) -
        (CATEGORIES.find((c) => c.id === b[0])?.order ?? 99)
    );
  }, [filtered, category, query, starredOnly]);

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">{t("tools.title")}</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            {t("tools.subtitle")}
          </p>
        </header>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <ToolSearch
            value={query}
            onChange={setQuery}
            placeholder={t("tools.searchPlaceholder")}
            className="w-full sm:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip
              active={category === "all"}
              onClick={() => setCategory("all")}
              label={t("tools.all")}
              count={manifests.length}
            />
            {CATEGORIES.filter((c) => !c.hidden)
              .map((c) => ({
                category: c,
                count: manifests.filter((m) => m.category === c.id).length,
              }))
              .filter((entry) => entry.count > 0)
              .map(({ category: c, count }) => (
                <Chip
                  key={c.id}
                  active={category === c.id}
                  onClick={() => setCategory(c.id)}
                  label={tCategory(c.id, c.label)}
                  count={count}
                />
              ))}
            <Chip
              active={category === "workflow"}
              onClick={() => setCategory("workflow")}
              label={tCategory("workflow", "Workflows")}
              count={manifests.filter((m) => m.kind === "workflow").length}
            />
            <Button
              type="button"
              variant={starredOnly ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setStarredOnly((v) => !v)}
              aria-pressed={starredOnly}
            >
              <Star className={starredOnly ? "fill-current" : undefined} />
              Starred
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No tools match"
            description="Try a different keyword or turn off the starred filter."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                  setStarredOnly(false);
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : groups ? (
          <div className="space-y-10">
            {groups.map(([categoryId, tools]) => {
              const info = CATEGORIES.find((c) => c.id === categoryId);
              const { featured, rest } = partitionCategoryTools(tools, info?.featured);
              const previewFeatured = featured.slice(0, 3);
              const previewCompact = rest.slice(0, 3);
              const hasMore = tools.length > previewFeatured.length + previewCompact.length;
              return (
                <section key={categoryId} className="space-y-4">
                  <div className="flex items-end justify-between gap-3 border-b border-border/70 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold tracking-tight">
                          {tCategory(categoryId, info?.label ?? "Workflows")}
                        </h2>
                        <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {tools.length}
                        </span>
                      </div>
                      {info?.description ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {info.description}
                        </p>
                      ) : null}
                    </div>
                    <Link
                      href={`/tools/${categoryId}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      {hasMore ? `Show all ${tools.length}` : "Open group"}
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                  <EditorBanner categoryId={categoryId} />
                  <ToolGrid ids={previewFeatured.map((t) => t.id)} />
                  {previewCompact.length ? (
                    <ToolGrid ids={previewCompact.map((t) => t.id)} compact />
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : (
          <ToolGrid ids={filtered.map((t) => t.id)} />
        )}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
        active
          ? "border-foreground/20 bg-foreground text-background"
          : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {label}
      {typeof count === "number" ? (
        <span
          className={cn(
            "font-mono text-[10px]",
            active ? "text-background/70" : "opacity-60"
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
