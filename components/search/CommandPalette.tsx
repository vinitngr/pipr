"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, Workflow as WorkflowIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Icon } from "@/lib/icons";
import { listAllManifests, listManifests } from "@/lib/tools/registry";
import { CATEGORY_LABEL } from "@/lib/tools/categories";
import { isBasicNode } from "@/lib/tools/palette";
import { categoryStyle } from "@/lib/theme/category-colors";
import type { ToolManifest } from "@/lib/tools/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Mode = "browse" | "node";

function hrefFor(manifest: ToolManifest): string {
  return manifest.kind === "workflow"
    ? `/workflows/${manifest.id.replace(/^wf:/, "")}`
    : `/tools/${encodeURIComponent(manifest.id)}`;
}

function bucketFor(manifest: ToolManifest): string {
  if (manifest.kind === "workflow") return "workflows";
  if (manifest.hidden) return "basics";
  return manifest.category;
}

export function CommandPalette({
  open,
  onOpenChange,
  mode = "browse",
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: Mode;
  onPick?: (manifest: ToolManifest) => void;
}) {
  const router = useRouter();
  const { locale, t, tToolName, tToolDesc, tCategory } = useI18n();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  const manifests = useMemo(() => {
    if (!open) return [];
    if (mode === "node") {
      return listAllManifests().filter(
        (manifest) => !manifest.hidden || isBasicNode(manifest.id)
      );
    }
    return listManifests();
  }, [mode, open]);

  const needle = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!needle) return manifests;
    return manifests.filter((manifest) => {
      const haystack = [
        tToolName(manifest.id, manifest.name),
        manifest.name,
        tToolDesc(manifest.id, manifest.description),
        manifest.description,
        tCategory(manifest.category, CATEGORY_LABEL[manifest.category] ?? manifest.category),
        manifest.category,
        ...(manifest.keywords ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
    // `t` helpers change with the active locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifests, needle, locale, tToolName, tToolDesc, tCategory]);

  useEffect(() => {
    setActive(0);
  }, [needle, open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    const item = results[active];
    if (!item) return;
    itemRefs.current.get(item.id)?.scrollIntoView({ block: "nearest" });
  }, [active, results]);

  const pick = (manifest: ToolManifest) => {
    onOpenChange(false);
    setQuery("");
    if (onPick) {
      onPick(manifest);
      return;
    }
    router.push(hrefFor(manifest));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (results.length ? (index + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) =>
        results.length ? (index - 1 + results.length) % results.length : 0
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = results[active];
      if (item) pick(item);
    }
  };

  const title = mode === "node" ? t("search.nodesTitle") : t("search.title");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[calc(100%-1.5rem)] gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("search.description")}
        </DialogDescription>

        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={
              mode === "node"
                ? t("search.nodesPlaceholder")
                : t("tools.searchPlaceholder")
            }
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            aria-label={title}
          />
          <kbd className="hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
            esc
          </kbd>
        </div>

        <div
          className="scrollbar-thin max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain p-1.5"
          role="listbox"
          aria-label={title}
        >
          {results.length ? (
            results.map((manifest, index) => {
              const bucket = bucketFor(manifest);
              const style = categoryStyle(bucket);
              const categoryLabel =
                bucket === "workflows"
                  ? t("common.workflows")
                  : bucket === "basics"
                    ? t("editor.basics")
                    : tCategory(
                        manifest.category,
                        CATEGORY_LABEL[manifest.category] ?? manifest.category
                      );
              const isActive = index === active;
              return (
                <button
                  key={manifest.id}
                  ref={(element) => {
                    if (element) itemRefs.current.set(manifest.id, element);
                    else itemRefs.current.delete(manifest.id);
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => pick(manifest)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-foreground hover:bg-accent/60"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-md border",
                      style.chip
                    )}
                  >
                    <Icon name={manifest.icon} className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium">
                        {tToolName(manifest.id, manifest.name)}
                      </span>
                      {manifest.kind === "workflow" ? (
                        <WorkflowIcon className="size-3 shrink-0 text-muted-foreground" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {tToolDesc(manifest.id, manifest.description)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border border-border/60 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide",
                      style.text
                    )}
                  >
                    {categoryLabel}
                  </span>
                  {isActive ? (
                    <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : null}
                </button>
              );
            })
          ) : (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              {mode === "node" ? t("search.noNodes") : t("search.empty")}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground">
          <span className="hidden sm:inline">{t("search.hint")}</span>
          <span className="ml-auto font-mono">
            {results.length} {t("common.results").toLowerCase()}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
