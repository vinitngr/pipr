"use client";

import { useRef, useState } from "react";
import { FilePlus2, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { displaySize, pageRotation } from "@/lib/pdf-editor/geometry";
import { movePages } from "@/lib/pdf-editor/ops";
import type { AnnotationMap, EditorDoc, EditorPage } from "@/lib/pdf-editor/types";
import { PageThumb } from "./PageThumb";

const THUMB_WIDTH = 168;

export function OrganizeView({
  pages,
  docs,
  annotations,
  selected,
  onSelect,
  onReorder,
  onDropFiles,
  onAnnotate,
}: {
  pages: EditorPage[];
  docs: Record<string, EditorDoc>;
  annotations: AnnotationMap;
  selected: ReadonlySet<string>;
  onSelect: (pageId: string, event: { shift: boolean; meta: boolean }) => void;
  onReorder: (pages: EditorPage[]) => void;
  onDropFiles: (files: File[]) => void;
  onAnnotate: (pageId: string) => void;
}) {
  const dragRef = useRef<string[] | null>(null);
  const [dropAt, setDropAt] = useState<{ id: string; place: "before" | "after" } | null>(null);

  const restIndexFor = (targetFullIndex: number): number => {
    const moving = new Set(dragRef.current ?? []);
    let restIndex = 0;
    for (let i = 0; i < targetFullIndex; i++) {
      if (!moving.has(pages[i].id)) restIndex++;
    }
    return restIndex;
  };

  const finishReorder = (targetId: string, place: "before" | "after") => {
    const ids = dragRef.current;
    dragRef.current = null;
    setDropAt(null);
    if (!ids?.length) return;
    const targetFullIndex = pages.findIndex((page) => page.id === targetId);
    if (targetFullIndex === -1) return;
    onReorder(
      movePages(pages, new Set(ids), restIndexFor(targetFullIndex), place)
    );
  };

  return (
    <div
      className="flex-1 overflow-y-auto px-5 py-5"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          setDropAt(null);
          dragRef.current = null;
          onDropFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <div
        className="grid gap-x-4 gap-y-5"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${THUMB_WIDTH}px, 1fr))` }}
      >
        {pages.map((page, index) => {
          const rotation = pageRotation(page);
          const size = displaySize(page, rotation);
          const isSelected = selected.has(page.id);
          const doc = page.docId ? docs[page.docId] : undefined;
          return (
            <div
              key={page.id}
              className={cn(
                "relative flex cursor-grab flex-col items-center rounded-xl p-2 transition-colors active:cursor-grabbing",
                isSelected ? "bg-primary/10" : "hover:bg-accent/50"
              )}
              draggable
              onDragStart={(event) => {
                const ids = selected.has(page.id) ? [...selected] : [page.id];
                dragRef.current = ids;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", ids.join(","));
              }}
              onDragEnd={() => {
                dragRef.current = null;
                setDropAt(null);
              }}
              onDragOver={(event) => {
                if (dragRef.current) event.preventDefault();
                const rect = event.currentTarget.getBoundingClientRect();
                const place: "before" | "after" =
                  event.clientX < rect.left + rect.width / 2 ? "before" : "after";
                setDropAt({ id: page.id, place });
              }}
              onDrop={(event) => {
                if (event.dataTransfer.files.length) return;
                event.preventDefault();
                event.stopPropagation();
                finishReorder(page.id, dropAt?.id === page.id ? dropAt.place : "before");
              }}
              onClick={(event) =>
                onSelect(page.id, { shift: event.shiftKey, meta: event.metaKey || event.ctrlKey })
              }
              onDoubleClick={() => onAnnotate(page.id)}
              title="Click to select · drag to move · double-click to mark up"
            >
              {dropAt?.id === page.id ? (
                <span
                  className={cn(
                    "pointer-events-none absolute inset-y-1 z-10 w-0.5 rounded-full bg-[#FF6B6B]",
                    dropAt.place === "before" ? "left-0.5" : "right-0.5"
                  )}
                />
              ) : null}
              <PageThumb
                page={page}
                doc={doc}
                hasAnnotations={(annotations[page.id]?.length ?? 0) > 0}
                selected={isSelected}
                width={THUMB_WIDTH}
              />
              <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-background/85 px-1.5 py-0.5 font-mono text-[10px] leading-none text-foreground/80">
                {index + 1}
              </span>
            </div>
          );
        })}
      </div>

      {pages.length === 0 ? (
        <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
          <FolderOpen className="size-8 opacity-60" />
          <p className="text-sm">Nothing left — add more files below</p>
          <button
            type="button"
            onClick={() => {
              const input = document.createElement("input");
              input.type = "file";
              input.multiple = true;
              input.accept = "application/pdf,image/*";
              input.onchange = () => onDropFiles(Array.from(input.files ?? []));
              input.click();
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent/70"
          >
            <FilePlus2 className="size-3.5" />
            Add files
          </button>
        </div>
      ) : null}
    </div>
  );
}
