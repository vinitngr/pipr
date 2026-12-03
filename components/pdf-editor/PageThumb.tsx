"use client";

import { useEffect, useState } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { displaySize, pageRotation } from "@/lib/pdf-editor/geometry";
import { renderPageThumbnail } from "@/lib/pdf-editor/render";
import type { EditorDoc, EditorPage } from "@/lib/pdf-editor/types";

/**
 * Live page thumbnail. Renders through the shared pdf.js cache/queue; the
 * <img> keeps the last data URL so re-renders (drag, selection) stay cheap.
 */
export function PageThumb({
  page,
  doc,
  hasAnnotations,
  selected,
  width = 168,
}: {
  page: EditorPage;
  doc: EditorDoc | undefined;
  hasAnnotations: boolean;
  selected: boolean;
  width?: number;
}) {
  const rotation = pageRotation(page);
  const size = displaySize(page, rotation);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    setFailed(false);
    renderPageThumbnail(doc.id, doc.bytes, page.index, rotation)
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [doc, page.index, rotation]);

  const height = Math.round((width * size.height) / size.width);

  return (
    <div
      className="relative overflow-hidden rounded-lg bg-background shadow-[0_1px_4px_rgb(0_0_0/0.14)]"
      style={{ width, height }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Page ${page.index + 1}`} className="size-full" draggable={false} />
      ) : failed ? (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <CircleAlert className="size-5" />
        </div>
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
        </div>
      )}
      {selected ? (
        <div className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-[#FF6B6B] ring-offset-0" />
      ) : null}
      {hasAnnotations ? (
        <span
          className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#FF6B6B]"
          title="Has annotations"
        />
      ) : null}
      {page.rotation !== 0 ? (
        <span className="absolute left-1.5 top-1.5 rounded bg-foreground/80 px-1 py-0.5 font-mono text-[9px] leading-none text-background">
          {page.rotation > 0 ? `↻ ${page.rotation}°` : `↺ ${360 - page.rotation}°`}
        </span>
      ) : null}
      <span
        className={cn(
          "absolute bottom-1.5 right-1.5 rounded bg-background/85 px-1.5 py-0.5 font-mono text-[10px] leading-none text-foreground/80"
        )}
      >
        {page.docId === null ? "blank" : ""}
      </span>
    </div>
  );
}
