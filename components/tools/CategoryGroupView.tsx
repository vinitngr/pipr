"use client";

import { useMemo } from "react";
import { ArrowLeft, Clock, Sparkles, Star } from "lucide-react";
import { LinkButton } from "@/components/ui/link-button";
import { ToolGrid } from "@/components/tools/ToolCard";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import { useRuns } from "@/lib/hooks/useRuns";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { listManifests } from "@/lib/tools/registry";
import { CATEGORIES, partitionCategoryTools } from "@/lib/tools/categories";
import { useI18n } from "@/lib/i18n";

export function CategoryGroupView({ categoryId }: { categoryId: string }) {
  const { t, tCategory } = useI18n();
  const { workflows } = useWorkflows();
  const { runs } = useRuns(30);
  const { isSaved } = useSavedContext();

  const categoryInfo = CATEGORIES.find((c) => c.id === categoryId);

  const tools = useMemo(() => {
    void workflows;
    return listManifests()
      .filter((m) => m.category === categoryId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [workflows, categoryId]);

  const byId = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);

  const recentIds = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const run of runs) {
      const id = run.toolId ?? (run.workflowId ? `wf:${run.workflowId}` : null);
      if (!id || seen.has(id) || !byId.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= 6) break;
    }
    return out;
  }, [runs, byId]);

  const starredIds = useMemo(
    () =>
      tools
        .filter((m) => isSaved(m.kind === "workflow" ? "workflow" : "tool", m.id))
        .map((m) => m.id),
    [tools, isSaved]
  );

  const { featured, rest } = useMemo(
    () => partitionCategoryTools(tools, categoryInfo?.featured),
    [tools, categoryInfo?.featured]
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <LinkButton variant="outline" size="sm" href="/tools" className="rounded-full">
            <ArrowLeft className="size-3.5" />
            {t("common.back")}
          </LinkButton>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {tCategory(categoryId, categoryInfo?.label ?? categoryId)}
              </h1>
              <span className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
                {tools.length}
              </span>
            </div>
            {categoryInfo?.description ? (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {categoryInfo.description}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {recentIds.length ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <Clock className="size-4 text-muted-foreground" />
            {t("tools.recentlyUsed")}
          </h2>
          <ToolGrid ids={recentIds} compact />
        </section>
      ) : null}

      {starredIds.length ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <Star className="size-4 text-warning" />
            {t("tools.starred")}
          </h2>
          <ToolGrid ids={starredIds} compact />
        </section>
      ) : null}

      {featured.length ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <Sparkles className="size-4 text-rose-500" />
            {t("tools.featured")}
          </h2>
          <ToolGrid ids={featured.map((t) => t.id)} />
        </section>
      ) : null}

      {rest.length ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight">
            {t("tools.more", {
              category: tCategory(categoryId, categoryInfo?.label ?? categoryId),
            })}
          </h2>
          <ToolGrid ids={rest.map((t) => t.id)} compact />
        </section>
      ) : null}
    </div>
  );
}
