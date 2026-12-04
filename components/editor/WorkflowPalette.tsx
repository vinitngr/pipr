"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { listAllManifests } from "@/lib/tools/registry";
import { CATEGORIES } from "@/lib/tools/categories";
import { isBasicNode } from "@/lib/tools/palette";
import { categoryStyle } from "@/lib/theme/category-colors";
import type { ToolManifest } from "@/lib/tools/types";
import { useLocalStorage } from "@/lib/hooks/useLocalStorage";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/lib/icons";
import { CommandPalette } from "@/components/search/CommandPalette";

interface Props {
  onPick: (manifest: ToolManifest) => void;
}

const OPEN_KEY = "pipr.editor.palette.open.v2";
const VISIBLE_PER_GROUP = 5;

export function WorkflowPalette({ onPick }: Props) {
  const { t, tToolName, tCategory } = useI18n();
  const [open, setOpen] = useLocalStorage<Record<string, boolean>>(OPEN_KEY, {
    basics: true,
    pdf: false,
    generators: false,
    text: false,
    math: false,
    security: false,
    files: false,
    workflows: true,
  });
  const [more, setMore] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);

  const manifests = useMemo(() => listAllManifests(), []);

  const grouped = useMemo(() => {
    const map = new Map<string, ToolManifest[]>();
    map.set("basics", []);
    for (const category of CATEGORIES) {
      if (category.hidden) continue;
      map.set(category.id, []);
    }
    map.set("workflows", []);
    for (const manifest of manifests) {
      let bucket: string;
      if (manifest.kind === "workflow") bucket = "workflows";
      else if (manifest.hidden && isBasicNode(manifest.id)) bucket = "basics";
      else if (manifest.hidden) continue; // other editor-only internals
      else bucket = manifest.category;
      const list = map.get(bucket);
      if (list) list.push(manifest);
    }
    return [...map.entries()].filter(([, items]) => items.length > 0);
  }, [manifests]);

  const labelFor = (categoryId: string) =>
    categoryId === "workflows"
      ? t("common.workflows")
      : categoryId === "basics"
        ? t("editor.basics")
        : tCategory(
            categoryId,
            CATEGORIES.find((category) => category.id === categoryId)?.label ??
              categoryId
          );

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      <div className="border-b border-border px-3 pb-2 pt-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("editor.palette")}
        </h2>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-8 w-full items-center gap-2 rounded-md border border-input bg-background px-2 text-left text-xs text-muted-foreground shadow-xs transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <Search className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            {t("search.nodesPlaceholder")}
          </span>
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px]">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-1.5 pb-3" aria-label={t("editor.palette")}>
        {grouped.map(([categoryId, items]) => {
          const style = categoryStyle(categoryId);
          const expanded = !!more[categoryId];
          const visible = expanded ? items : items.slice(0, VISIBLE_PER_GROUP);
          return (
            <Section
              key={categoryId}
              label={labelFor(categoryId)}
              open={!!open[categoryId]}
              onToggle={() =>
                setOpen((prev) => ({ ...prev, [categoryId]: !prev[categoryId] }))
              }
              count={items.length}
              tint={style.tint}
              dot={style.dot}
              expanded={expanded}
              hiddenCount={
                items.length > VISIBLE_PER_GROUP
                  ? items.length - VISIBLE_PER_GROUP
                  : 0
              }
              onMore={() =>
                setMore((prev) => ({ ...prev, [categoryId]: !prev[categoryId] }))
              }
            >
              {items.length ? (
                <ul className="space-y-0.5">
                  {visible.map((manifest) => (
                    <li key={manifest.id}>
                      <button
                        type="button"
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData(
                            "application/pipr-node",
                            manifest.id
                          );
                          event.dataTransfer.effectAllowed = "copy";
                        }}
                        onClick={() => onPick(manifest)}
                        className="group flex w-full cursor-grab items-center gap-2 rounded-md border border-transparent px-1.5 py-1.5 text-left text-xs transition-colors hover:border-foreground/15 hover:bg-accent/60 active:cursor-grabbing"
                      >
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded-[5px] border",
                            style.chip
                          )}
                        >
                          <Icon name={manifest.icon} className="size-3" />
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {tToolName(manifest.id, manifest.name)}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[9px] uppercase tracking-wide",
                            style.text
                          )}
                        >
                          {manifest.kind === "workflow"
                            ? "wf"
                            : categoryId === "basics"
                              ? "node"
                              : manifest.category.slice(0, 3)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-1 text-[11px] text-muted-foreground">
                  {t("editor.noMatches")}
                </p>
              )}
            </Section>
          );
        })}
      </nav>

      <CommandPalette
        mode="node"
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onPick={onPick}
      />
    </div>
  );
}

function Section({
  label,
  open,
  onToggle,
  count,
  tint,
  dot,
  expanded,
  hiddenCount,
  onMore,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  count?: number;
  tint: string;
  dot: string;
  expanded: boolean;
  hiddenCount: number;
  onMore: () => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className={cn("mt-1 rounded-md pb-0.5", tint)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
      >
        {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
        <span className={cn("size-1.5 shrink-0 rounded-full", dot)} />
        <span className="flex-1">{label}</span>
        {typeof count === "number" ? (
          <span className="rounded-sm bg-background/70 px-1 font-mono text-[10px]">{count}</span>
        ) : null}
      </button>
      {open ? (
        <div className="px-1 pt-0.5">
          {children}
          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={onMore}
              className="mt-1 flex w-full items-center justify-center gap-1 rounded-md py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground"
            >
              {expanded ? (
                <>
                  {t("common.showLess")} <ChevronDown className="size-3" />
                </>
              ) : (
                <>
                  {t("common.showMore")} ({hiddenCount}){" "}
                  <ChevronRight className="size-3" />
                </>
              )}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
