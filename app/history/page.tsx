"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, Trash2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/layout/EmptyState";
import { useRuns } from "@/lib/hooks/useRuns";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/utils/format";

export default function HistoryPage() {
  const { t } = useI18n();
  const { runs, clear } = useRuns();
  const [filter, setFilter] = useState<"all" | "success" | "failed">("all");

  const visible = runs.filter((run) =>
    filter === "all" ? true : filter === "success" ? run.ok : !run.ok
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("history.title")}
        description={t("history.subtitle")}
        actions={
          <div className="flex items-center gap-1">
            {(["all", "success", "failed"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={filter === value ? "secondary" : "ghost"}
                size="xs"
                onClick={() => setFilter(value)}
              >
                {value === "all"
                  ? t("history.filterAll")
                  : value === "success"
                    ? t("history.filterSuccess")
                    : t("history.filterFailed")}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clear()}
              disabled={!runs.length}
            >
              <Trash2 />
              {t("history.clear")}
            </Button>
          </div>
        }
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title={t("history.emptyTitle")}
          description={t("history.emptyDesc")}
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {visible.map((run) => (
            <li
              key={run.id}
              className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
            >
              <span
                className={
                  "inline-flex size-5 items-center justify-center rounded-full " +
                  (run.ok
                    ? "bg-success/15 text-success"
                    : "bg-destructive/15 text-destructive")
                }
              >
                {run.ok ? (
                  <CircleCheck className="size-3" />
                ) : (
                  <CircleAlert className="size-3" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{run.title}</div>
                <div className="truncate font-mono text-[11px] text-muted-foreground">
                  {run.ms} ms · {run.outputs.slice(0, 2).join(" · ") || "—"}
                </div>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {formatRelative(run.at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
