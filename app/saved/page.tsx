"use client";

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/layout/EmptyState";
import { ToolCard } from "@/components/tools/ToolCard";
import { Button } from "@/components/ui/button";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { listManifests } from "@/lib/tools/registry";
import { useI18n } from "@/lib/i18n";

export default function SavedPage() {
  const { t } = useI18n();
  const { items, clear } = useSavedContext();
  const [filter, setFilter] = useState<"all" | "tool" | "workflow">("all");

  const ids = useMemo(() => {
    const known = new Set(listManifests().map((m) => m.id));
    return items
      .filter((item) => (filter === "all" ? true : item.kind === filter))
      .filter((item) => known.has(item.refId))
      .map((item) => item.refId);
  }, [items, filter]);

  return (
    <PageContainer>
      <PageHeader
        title={t("saved.title")}
        description={t("saved.subtitle")}
        actions={
          <div className="flex items-center gap-1">
            {(["all", "tool", "workflow"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={filter === value ? "secondary" : "ghost"}
                size="xs"
                onClick={() => setFilter(value)}
              >
                {value === "all"
                  ? t("saved.filterAll")
                  : value === "tool"
                    ? t("saved.filterTools")
                    : t("saved.filterWorkflows")}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clear()}
              disabled={!items.length}
            >
              {t("saved.clear")}
            </Button>
          </div>
        }
      />

      {ids.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={t("saved.emptyTitle")}
          description={t("saved.emptyDesc")}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {ids.map((id) => (
            <ToolCard key={id} id={id} compact />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
