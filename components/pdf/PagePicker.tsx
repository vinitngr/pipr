"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, GripVertical, LoaderCircle, RotateCcw } from "lucide-react";
import type { BinaryValue } from "@/lib/types";
import { fmtBytes } from "@/lib/utils/format";
import {
  getPdfPageCount,
  renderPdfThumbnail,
} from "@/lib/pdf/thumbnails";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PagePickerMode =
  | "include"
  | "exclude"
  | "reorder"
  | "rotate"
  | "split";

interface PagePickerProps {
  pdf: BinaryValue;
  /** Pages in 1-based range syntax, e.g. "1-3, 5". Empty = all. */
  value: string;
  onChange: (next: string) => void;
  mode?: PagePickerMode;
  disabled?: boolean;
}

const MODE_HINT: Record<PagePickerMode, string> = {
  include: "Click pages to keep — the first click starts a fresh pick.",
  exclude: "Click pages to remove. Nothing highlighted removes nothing.",
  reorder: "Drag pages to rearrange, or use the arrow buttons.",
  rotate: "Click pages to rotate — the first click starts a fresh pick.",
  split: "Click pages to include in this group.",
};

function parseOrder(value: string, total: number): number[] {
  const trimmed = value.trim();
  if (!trimmed) return Array.from({ length: total }, (_, i) => i);
  const out: number[] = [];
  const seen = new Set<number>();
  for (const part of trimmed.split(",").map((p) => p.trim()).filter(Boolean)) {
    if (part.includes("-")) {
      const [rawA, rawB] = part.split("-");
      const a = parseInt(rawA, 10) || 1;
      const b = rawB ? parseInt(rawB, 10) || total : total;
      const step = a <= b ? 1 : -1;
      for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
        const idx = i - 1;
        if (idx >= 0 && idx < total && !seen.has(idx)) {
          seen.add(idx);
          out.push(idx);
        }
      }
    } else {
      const n = parseInt(part, 10);
      const idx = n - 1;
      if (Number.isFinite(n) && idx >= 0 && idx < total && !seen.has(idx)) {
        seen.add(idx);
        out.push(idx);
      }
    }
  }
  return out;
}

function parseSet(value: string, total: number): Set<number> {
  return new Set(parseOrder(value, total));
}

function formatOrder(order: number[]): string {
  if (!order.length) return "";
  const parts: string[] = [];
  let start = order[0];
  let prev = order[0];
  const flush = () => {
    if (start === prev) parts.push(String(start + 1));
    else if (prev - start === 1) parts.push(`${start + 1}, ${prev + 1}`);
    else parts.push(`${start + 1}-${prev + 1}`);
  };
  for (let i = 1; i < order.length; i++) {
    const cur = order[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    flush();
    start = cur;
    prev = cur;
  }
  flush();
  return parts.join(", ");
}

function rangesFromSelection(selection: Set<number>): string {
  if (!selection.size) return "";
  return formatOrder([...selection].sort((a, b) => a - b));
}

export function PagePicker({
  pdf,
  value,
  onChange,
  mode = "include",
  disabled,
}: PagePickerProps) {
  const [total, setTotal] = useState<number | null>(null);
  const [thumbs, setThumbs] = useState<(string | null)[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setTotal(null);
    setThumbs([]);
    (async () => {
      try {
        const count = await getPdfPageCount(pdf.bytes);
        if (cancelled) return;
        setTotal(count);
        setThumbs(Array(count).fill(null));
        // Pre-render the first 20 pages in the background so thumbnails appear immediately
        const limit = Math.min(count, 20);
        for (let i = 0; i < limit; i++) {
          if (cancelled) return;
          try {
            const url = await renderPdfThumbnail(pdf.bytes, i, 0.45);
            if (cancelled) return;
            setThumbs((current) => {
              const next = [...current];
              next[i] = url;
              return next;
            });
          } catch {
            // ignore individual thumbnail failure
          }
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf]);

  const selection = useMemo(() => {
    if (total === null) return new Set<number>();
    // In exclude mode the stored value IS the "pages to remove" set, so an
    // empty value means remove nothing — not "all pages".
    if (mode === "exclude" && !value.trim()) return new Set<number>();
    return parseSet(value, total);
  }, [value, total, mode]);

  const isReorder = mode === "reorder";
  const visibleOrder = useMemo(() => {
    if (!isReorder || total === null) return [];
    const parsed = parseOrder(value, total);
    if (!parsed.length) return Array.from({ length: total }, (_, i) => i);
    // Ensure all pages remain visible in reorder mode by appending any omitted pages at the end
    const seen = new Set(parsed);
    const rest: number[] = [];
    for (let i = 0; i < total; i++) {
      if (!seen.has(i)) rest.push(i);
    }
    return [...parsed, ...rest];
  }, [isReorder, value, total]);

  const movePage = (fromIndex: number, toIndex: number) => {
    if (disabled || total === null) return;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= visibleOrder.length ||
      toIndex >= visibleOrder.length
    ) {
      return;
    }
    const next = [...visibleOrder];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange(formatOrder(next));
  };

  const toggle = (page: number) => {
    if (disabled || total === null || isReorder) return;
    // Include/rotate: an empty value currently means "every page", so the
    // first click must START a fresh pick with just that page — otherwise the
    // click would deselect the page and the tool would apply to all others.
    const startFresh = mode !== "exclude" && !value.trim();
    const next = startFresh ? new Set<number>([page]) : new Set(selection);
    if (!startFresh) {
      if (next.has(page)) next.delete(page);
      else next.add(page);
    }
    onChange(rangesFromSelection(next));
  };

  const setAll = (all: boolean) => {
    if (disabled || total === null) return;
    if (mode === "exclude") {
      // Exclude: "" = remove nothing, so "All" must be written explicitly.
      if (!all) {
        onChange("");
        return;
      }
      const every = new Set<number>();
      for (let i = 0; i < total; i++) every.add(i);
      onChange(rangesFromSelection(every));
      return;
    }
    // Include/rotate: "" is the only syntax for "every page".
    onChange("");
  };

  const invert = () => {
    if (disabled || total === null) return;
    const next = new Set<number>();
    for (let i = 0; i < total; i++) if (!selection.has(i)) next.add(i);
    onChange(rangesFromSelection(next));
  };

  const loadThumb = async (pageIndex: number) => {
    if (thumbs[pageIndex] !== null) return;
    try {
      const url = await renderPdfThumbnail(pdf.bytes, pageIndex, 0.45);
      setThumbs((current) => {
        const next = [...current];
        next[pageIndex] = url;
        return next;
      });
    } catch {
      // ignore
    }
  };

  const displayIndices: number[] = isReorder
    ? visibleOrder
    : total
      ? Array.from({ length: total }, (_, i) => i)
      : [];

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-foreground">{pdf.name}</span>
        <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          {fmtBytes(pdf.bytes.length)}
        </span>
        {total !== null ? (
          <span className="rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-700 dark:text-rose-300">
            {total} page{total === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
        {isReorder ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onChange("")}
            disabled={disabled}
          >
            <RotateCcw className="size-3" />
            Reset order
          </Button>
        ) : mode === "exclude" ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setAll(true)}
              disabled={disabled}
            >
              All
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setAll(false)}
              disabled={disabled}
            >
              None
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={invert}
              disabled={disabled}
            >
              Invert
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setAll(true)}
              disabled={disabled}
            >
              All pages
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={invert}
              disabled={disabled}
            >
              Invert
            </Button>
          </>
        )}
        <span className="ml-auto text-[11px] text-muted-foreground">
          {MODE_HINT[mode]}
        </span>
      </div>

      {total === null ? (
        <div className="flex h-36 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-xs text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Reading pages…
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {displayIndices.map((page, orderIndex) => {
            const selected = isReorder ? true : selection.has(page);
            const url = thumbs[page];
            return (
              <div
                key={`${page}-${orderIndex}`}
                draggable={isReorder && !disabled}
                onDragStart={(event) => {
                  if (!isReorder || disabled) return;
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(orderIndex));
                  setDragIndex(orderIndex);
                }}
                onDragOver={(event) => {
                  if (!isReorder || dragIndex === null || disabled) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragOverIndex(orderIndex);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === orderIndex) setDragOverIndex(null);
                }}
                onDrop={(event) => {
                  if (!isReorder || disabled) return;
                  event.preventDefault();
                  const fromRaw = event.dataTransfer.getData("text/plain");
                  const from = dragIndex ?? (fromRaw ? parseInt(fromRaw, 10) : -1);
                  if (from >= 0) movePage(from, orderIndex);
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onMouseEnter={() => void loadThumb(page)}
                className={cn(
                  "group relative flex aspect-[3/4] flex-col overflow-hidden rounded-xl border bg-background transition-all",
                  isReorder && !disabled && "cursor-grab active:cursor-grabbing",
                  dragIndex === orderIndex && "opacity-50",
                  dragOverIndex === orderIndex && dragIndex !== orderIndex
                    ? "border-primary ring-2 ring-primary/40 scale-[1.02]"
                    : selected
                      ? "border-primary/70 ring-1 ring-primary/30"
                      : "border-border hover:border-foreground/30"
                )}
              >
                {isReorder ? (
                  <div className="relative flex-1 overflow-hidden bg-muted/60 p-1.5">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={`Page ${page + 1}`}
                        className="pointer-events-none h-full w-full rounded object-contain shadow-xs"
                        draggable={false}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
                        p.{page + 1}
                      </div>
                    )}
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-md border border-border/80 bg-background/95 px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-xs">
                      <GripVertical className="size-2.5 text-muted-foreground" />
                      #{orderIndex + 1}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggle(page)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className="relative flex-1 overflow-hidden bg-muted/60 p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={`Page ${page + 1}`}
                        className="h-full w-full rounded object-contain shadow-xs"
                        draggable={false}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
                        p.{page + 1}
                      </div>
                    )}
                  </button>
                )}

                <div
                  className={cn(
                    "flex items-center justify-between gap-1 border-t px-2 py-1 font-mono text-[10px]",
                    selected
                      ? "border-primary/30 bg-primary/10 text-foreground font-medium"
                      : "border-border bg-muted/40 text-muted-foreground"
                  )}
                >
                  <span>
                    {isReorder ? `Page ${page + 1}` : `p.${page + 1}`}
                  </span>
                  {isReorder ? (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label="Move page earlier"
                        disabled={disabled || orderIndex === 0}
                        onClick={() => movePage(orderIndex, orderIndex - 1)}
                        className="rounded p-0.5 hover:bg-background disabled:opacity-30"
                      >
                        <ArrowLeft className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move page later"
                        disabled={disabled || orderIndex === displayIndices.length - 1}
                        onClick={() => movePage(orderIndex, orderIndex + 1)}
                        className="rounded p-0.5 hover:bg-background disabled:opacity-30"
                      >
                        <ArrowRight className="size-3" />
                      </button>
                    </div>
                  ) : selected ? (
                    <span className="size-2 rounded-full bg-primary" />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
