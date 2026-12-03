"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { uid } from "@/lib/utils/id";
import {
  boxToDisplay,
  displaySize,
  displayToPage,
  normalizeBox,
  pageRotation,
  pageToDisplay,
  type Rotation,
} from "@/lib/pdf-editor/geometry";
import { renderPageInto, type RenderHandle } from "@/lib/pdf-editor/render";
import type {
  Annotation,
  EditorDoc,
  EditorPage,
  EditorStyle,
  ImageAnnotation,
  LineAnnotation,
  PathAnnotation,
  ShapeAnnotation,
  TextAnnotation,
} from "@/lib/pdf-editor/types";
import type { EditorTool } from "./tools";

const LINE_HEIGHT = 1.25;
const ASCENT = 0.75;

let measureContext: CanvasRenderingContext2D | null = null;
function measurePt(text: string, fontSize: number): number {
  if (typeof document === "undefined") return text.length * fontSize * 0.55;
  if (!measureContext) {
    const canvas = document.createElement("canvas");
    measureContext = canvas.getContext("2d");
  }
  if (!measureContext) return text.length * fontSize * 0.55;
  measureContext.font = `${fontSize}px Helvetica, Arial, sans-serif`;
  return measureContext.measureText(text).width;
}

export function textBoxPt(ann: Pick<TextAnnotation, "text" | "fontSize">): {
  w: number;
  h: number;
} {
  const lines = ann.text.split("\n");
  const width = Math.max(8, ...lines.map((line) => measurePt(line || " ", ann.fontSize)));
  return { w: width, h: lines.length * ann.fontSize * LINE_HEIGHT };
}

export function toolCursor(tool: EditorTool): string {
  switch (tool) {
    case "select":
      return "default";
    case "text":
      return "text";
    case "eraser":
      return "pointer";
    default:
      return "crosshair";
  }
}

interface Norm {
  x: number;
  y: number;
}

type Gesture =
  | { kind: "draw"; id: string; start: Norm }
  | { kind: "move"; id: string; last: Norm }
  | { kind: "resize"; id: string; corner: number; anchor: Norm }
  | { kind: "endpoint"; id: string; end: 1 | 2 };

export function AnnotateView({
  page,
  doc,
  annotations,
  tool,
  style,
  selectedId,
  onSelect,
  onGestureStart,
  onChange,
  onDone,
  pageIndex,
  pageCount,
  onPrev,
  onNext,
  zoom,
}: {
  page: EditorPage;
  doc: EditorDoc | undefined;
  annotations: Annotation[];
  tool: EditorTool;
  style: EditorStyle;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onGestureStart: () => void;
  onChange: (next: Annotation[], opts?: { commit?: boolean }) => void;
  onDone: () => void;
  pageIndex: number;
  pageCount: number;
  onPrev: () => void;
  onNext: () => void;
  zoom: number;
}) {
  const rotation = pageRotation(page);
  const disp = displaySize(page, rotation);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const draftRef = useRef<Annotation | null>(null);
  const workingRef = useRef<Annotation[] | null>(null);
  const [draft, setDraft] = useState<Annotation | null>(null);
  const [rendered, setRendered] = useState(false);
  const [fit, setFit] = useState(1);
  const [fitReady, setFitReady] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const editingRef = useRef<HTMLTextAreaElement>(null);

  const drawingTool = tool === "pen" || tool === "highlight";
  const shapeTool = tool === "rect" || tool === "ellipse";
  const lineTool = tool === "line" || tool === "arrow";
  const elementsInteractive = tool === "select" || tool === "eraser";

  // ---------------------------------------------------------------- layout
  // useLayoutEffect + a rAF re-check: the first measure can land before the
  // layout (rail/panel) settles, and scrollbars can change the content box —
  // both made the page render oversized or tiny until the next resize event.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const update = () => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (!cw || !ch) return;
      const pad = 48;
      const next = Math.max(
        0.05,
        Math.min((cw - pad) / disp.width, (ch - pad) / disp.height)
      );
      setFit((current) => (Math.abs(current - next) > 0.002 ? next : current));
      fitUpdateRef.current = update;
      setFitReady(true);
    };
    update();
    const raf = requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [disp.width, disp.height]);

  const scale = fit * zoom;
  const px = { w: Math.round(disp.width * scale), h: Math.round(disp.height * scale) };

  // ---------------------------------------------------------------- render
  const fitUpdateRef = useRef<() => void>(() => {});
  const renderHandleRef = useRef<RenderHandle | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !doc || !fitReady) return;
    const handle: RenderHandle = { cancelled: false, task: null };
    renderHandleRef.current?.task?.cancel();
    const previous = renderHandleRef.current;
    if (previous) previous.cancelled = true;
    renderHandleRef.current = handle;
    setRendered(false);
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    renderPageInto(doc.id, doc.bytes, page.index, canvas, scale * dpr, rotation, handle)
      .then(() => {
        if (handle.cancelled) return;
        setRendered(true);
        // Layout may have settled after the first measure — re-fit once.
        fitUpdateRef.current();
      })
      .catch(() => {
        if (!handle.cancelled) setRendered(true);
      });
    return () => {
      handle.cancelled = true;
      handle.task?.cancel();
    };
  }, [doc, page.index, rotation, scale, fitReady]);

  useEffect(
    () => () => {
      const handle = renderHandleRef.current;
      if (handle) {
        handle.cancelled = true;
        handle.task?.cancel();
      }
    },
    []
  );

  // ----------------------------------------------------------- coordinates
  const pointerToPage = useCallback(
    (clientX: number, clientY: number): Norm => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      const dx = (clientX - rect.left) / rect.width;
      const dy = (clientY - rect.top) / rect.height;
      return displayToPage(rotation, dx, dy);
    },
    [rotation]
  );

  // ------------------------------------------------------------- gestures
  const startGesture = (gesture: Gesture, event: React.PointerEvent) => {
    gestureRef.current = gesture;
    svgRef.current?.setPointerCapture(event.pointerId);
  };

  const onCanvasPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    if (editing) return;
    const start = pointerToPage(event.clientX, event.clientY);

    if (drawingTool) {
      const ann: PathAnnotation = {
        id: uid(),
        pageId: page.id,
        type: tool === "pen" ? "path" : "highlight",
        color: style.color,
        opacity: style.opacity,
        width: style.strokeWidth,
        points: [[start.x, start.y]],
      };
      draftRef.current = ann;
      setDraft(ann);
      startGesture({ kind: "draw", id: ann.id, start }, event);
      return;
    }
    if (shapeTool) {
      const ann: ShapeAnnotation = {
        id: uid(),
        pageId: page.id,
        type: tool,
        color: style.color,
        opacity: style.opacity,
        width: style.strokeWidth,
        fill: false,
        x: start.x,
        y: start.y,
        w: 0,
        h: 0,
      };
      draftRef.current = ann;
      setDraft(ann);
      startGesture({ kind: "draw", id: ann.id, start }, event);
      return;
    }
    if (lineTool) {
      const ann: LineAnnotation = {
        id: uid(),
        pageId: page.id,
        type: tool,
        color: style.color,
        opacity: style.opacity,
        width: style.strokeWidth,
        x1: start.x,
        y1: start.y,
        x2: start.x,
        y2: start.y,
      };
      draftRef.current = ann;
      setDraft(ann);
      startGesture({ kind: "draw", id: ann.id, start }, event);
      return;
    }
    if (tool === "text") {
      openNewText(start);
      return;
    }
    onSelect(null);
  };

  const onElementPointerDown = (ann: Annotation) => (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (tool === "eraser") {
      onChange(annotations.filter((item) => item.id !== ann.id), { commit: true });
      onSelect(null);
      return;
    }
    if (tool !== "select") return;
    onSelect(ann.id);
    if (editing) return;
    onGestureStart();
    workingRef.current = annotations;
    startGesture({ kind: "move", id: ann.id, last: pointerToPage(event.clientX, event.clientY) }, event);
  };

  const onHandlePointerDown = (ann: Annotation, corner: number, event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    onSelect(ann.id);
    onGestureStart();
    workingRef.current = annotations;
    const current = pointerToPage(event.clientX, event.clientY);
    if (ann.type === "line" || ann.type === "arrow") {
      startGesture({ kind: "endpoint", id: ann.id, end: corner === 0 ? 1 : 2 }, event);
      return;
    }
    const box = boxOf(ann);
    if (!box) return;
    const anchor = {
      x: corner % 2 === 0 ? box.x + box.w : box.x,
      y: corner < 2 ? box.y + box.h : box.y,
    };
    startGesture({ kind: "resize", id: ann.id, corner, anchor }, event);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    event.preventDefault();
    const pagePoint = pointerToPage(event.clientX, event.clientY);

    if (gesture.kind === "draw") {
      setDraft((current) => {
        if (!current || current.id !== gesture.id) return current;
        let next: Annotation = current;
        if (current.type === "path") {
          next = { ...current, points: [...current.points, [pagePoint.x, pagePoint.y] as [number, number]] };
        } else if (current.type === "rect" || current.type === "ellipse") {
          const box = normalizeBox(gesture.start.x, gesture.start.y, pagePoint.x, pagePoint.y);
          next = { ...current, x: box.x, y: box.y, w: box.w, h: box.h };
        } else if (current.type === "line" || current.type === "arrow") {
          next = { ...current, x2: pagePoint.x, y2: pagePoint.y };
        }
        draftRef.current = next;
        return next;
      });
      return;
    }

    const working = workingRef.current ?? annotations;
    const index = working.findIndex((item) => item.id === gesture.id);
    if (index === -1) return;
    const target = working[index];
    let next: Annotation = target;

    if (gesture.kind === "move") {
      const delta = { x: pagePoint.x - gesture.last.x, y: pagePoint.y - gesture.last.y };
      if (Math.abs(delta.x) < Number.EPSILON && Math.abs(delta.y) < Number.EPSILON) return;
      next = translateAnnotation(target, delta.x, delta.y);
      gestureRef.current = { ...gesture, last: pagePoint };
    } else if (gesture.kind === "resize") {
      const box = normalizeBox(gesture.anchor.x, gesture.anchor.y, pagePoint.x, pagePoint.y);
      if (target.type === "rect" || target.type === "ellipse" || target.type === "image") {
        next = { ...target, x: box.x, y: box.y, w: box.w, h: box.h } as Annotation;
      }
    } else if (gesture.kind === "endpoint") {
      if (target.type === "line" || target.type === "arrow") {
        next =
          gesture.end === 1
            ? { ...target, x1: pagePoint.x, y1: pagePoint.y }
            : { ...target, x2: pagePoint.x, y2: pagePoint.y };
      }
    }

    const updated = working.slice();
    updated[index] = next;
    workingRef.current = updated;
    onChange(updated);
  };

  const onPointerUp = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    workingRef.current = null;
    if (!gesture || gesture.kind !== "draw") return;
    const finished = draftRef.current;
    setDraft(null);
    draftRef.current = null;
    if (!finished || finished.id !== gesture.id) return;
    const committed = finalizeDraft(finished, gesture);
    if (!committed) return;
    onChange([...annotations, committed], { commit: true });
    onSelect(committed.id);
  };

  // ------------------------------------------------------------ text edit
  const openNewText = (at: Norm) => {
    const id = uid();
    setEditing({ id, text: "" });
    const ann: TextAnnotation = {
      id,
      pageId: page.id,
      type: "text",
      color: style.color,
      opacity: style.opacity,
      x: Math.max(0, Math.min(0.95, at.x)),
      y: Math.max(0, Math.min(0.98, at.y)),
      text: "",
      fontSize: style.fontSize,
      rot: rotation,
    };
    setDraft(ann);
    draftRef.current = ann;
    setTimeout(() => editingRef.current?.focus(), 0);
  };

  const openExistingText = (ann: TextAnnotation) => {
    setEditing({ id: ann.id, text: ann.text });
    setDraft(ann);
    draftRef.current = ann;
    setTimeout(() => editingRef.current?.focus(), 0);
  };

  const commitText = () => {
    const current = editing;
    const draftAnn = draftRef.current;
    setEditing(null);
    setDraft(null);
    draftRef.current = null;
    if (!current || !draftAnn || draftAnn.type !== "text") return;
    const text = current.text.replace(/\s+$/g, "");
    const exists = annotations.some((item) => item.id === current.id);
    if (!text.trim()) {
      if (exists) onChange(annotations.filter((item) => item.id !== current.id), { commit: true });
      return;
    }
    const finished: TextAnnotation = { ...draftAnn, text };
    onChange(
      exists
        ? annotations.map((item) => (item.id === finished.id ? finished : item))
        : [...annotations, finished],
      { commit: true }
    );
    onSelect(finished.id);
  };

  // ------------------------------------------------------------- rendering
  const visible = useMemo(
    () => [...annotations, ...(draft ? [draft] : [])],
    [annotations, draft]
  );

  return (
    <div
      ref={containerRef}
      className="relative flex min-w-0 flex-1 touch-none overflow-auto p-6"
    >
      {/* margin:auto centers the page when it fits and falls back to
          top-left scrolling when zoomed in — justify-center would clip the
          left edge instead. */}
      <div className="relative m-auto shrink-0" style={{ width: px.w, height: px.h }}>
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full rounded-sm bg-white shadow-[0_2px_16px_rgb(0_0_0/0.18)]"
          style={{ width: px.w, height: px.h }}
        />
        {!rendered ? (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <LoaderCircle className="size-6 animate-spin" />
          </div>
        ) : null}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${disp.width} ${disp.height}`}
          className="absolute inset-0 size-full touch-none"
          style={{ cursor: toolCursor(tool) }}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <g style={{ pointerEvents: elementsInteractive ? "auto" : "none" }}>
            {visible.map((ann) => (
              <AnnotationElement
                key={ann.id}
                ann={ann}
                page={page}
                rotation={rotation}
                scale={scale}
                selected={ann.id === selectedId && tool === "select"}
                isDraft={ann.id === draft?.id}
                onPointerDown={onElementPointerDown(ann)}
                onDoubleClick={
                  ann.type === "text" && tool === "select"
                    ? () => openExistingText(ann as TextAnnotation)
                    : undefined
                }
                onHandleDown={onHandlePointerDown}
              />
            ))}
          </g>
        </svg>
        {editing && draft && draft.type === "text" ? (
          <TextEditor
            ann={draft as TextAnnotation}
            page={page}
            rotation={rotation}
            scale={scale}
            value={editing.text}
            onChange={(text) => setEditing({ ...editing, text })}
            onCommit={commitText}
            inputRef={editingRef}
          />
        ) : null}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-background/90 px-1.5 py-1 shadow-[0_2px_10px_rgb(0_0_0/0.15)] backdrop-blur">
          <Button variant="ghost" size="icon-sm" onClick={onPrev} disabled={pageIndex === 0} aria-label="Previous page">
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-20 text-center font-mono text-[11px] text-muted-foreground">
            {pageIndex + 1} of {pageCount}
          </span>
          <Button variant="ghost" size="icon-sm" onClick={onNext} disabled={pageIndex >= pageCount - 1} aria-label="Next page">
            <ChevronRight className="size-4" />
          </Button>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button variant="secondary" size="sm" className="h-7 gap-1 px-2.5 text-xs" onClick={onDone}>
            <Check className="size-3.5" />
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ helpers

function boxOf(ann: Annotation): { x: number; y: number; w: number; h: number } | null {
  if (ann.type === "rect" || ann.type === "ellipse" || ann.type === "image") {
    return { x: ann.x, y: ann.y, w: ann.w, h: ann.h };
  }
  return null;
}

function translateAnnotation(ann: Annotation, dx: number, dy: number): Annotation {
  switch (ann.type) {
    case "path":
    case "highlight":
      return {
        ...ann,
        points: ann.points.map(([x, y]) => [x + dx, y + dy] as [number, number]),
      };
    case "rect":
    case "ellipse":
    case "image":
    case "text":
      return { ...ann, x: ann.x + dx, y: ann.y + dy };
    case "line":
    case "arrow":
      return { ...ann, x1: ann.x1 + dx, y1: ann.y1 + dy, x2: ann.x2 + dx, y2: ann.y2 + dy };
  }
}

function finalizeDraft(draft: Annotation, gesture: Gesture & { kind: "draw" }): Annotation | null {
  if (draft.type === "path") return draft; // single point renders as a dot
  if (draft.type === "rect" || draft.type === "ellipse") {
    if (draft.w < 0.01 && draft.h < 0.01) {
      return {
        ...draft,
        x: Math.max(0, Math.min(0.8, gesture.start.x - 0.1)),
        y: Math.max(0, Math.min(0.85, gesture.start.y - 0.075)),
        w: 0.2,
        h: 0.15,
      };
    }
    return draft;
  }
  if (draft.type === "line" || draft.type === "arrow") {
    if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 0.01) {
      return {
        ...draft,
        x1: Math.max(0, gesture.start.x - 0.15),
        x2: Math.min(1, gesture.start.x + 0.15),
        y1: gesture.start.y,
        y2: gesture.start.y,
      };
    }
    return draft;
  }
  return null;
}

// ------------------------------------------------------- annotation element

function AnnotationElement({
  ann,
  page,
  rotation,
  scale,
  selected,
  isDraft,
  onPointerDown,
  onDoubleClick,
  onHandleDown,
}: {
  ann: Annotation;
  page: EditorPage;
  rotation: Rotation;
  scale: number;
  selected: boolean;
  /** In-progress gesture — suppress click-artifacts like the pen dot. */
  isDraft?: boolean;
  onPointerDown: (event: React.PointerEvent) => void;
  onDoubleClick?: () => void;
  onHandleDown: (ann: Annotation, corner: number, event: React.PointerEvent) => void;
}) {
  const handle = 9 / scale;
  const outline = 1.5 / scale;
  const common = {
    onPointerDown,
    onDoubleClick,
    style: { cursor: "move" as const },
  };

  switch (ann.type) {
    case "path":
    case "highlight": {
      const [first] = ann.points;
      const head = pageToDisplay(rotation, first[0], first[1]);
      const hx = head.x * page.widthPt;
      const hy = head.y * page.heightPt;
      return (
        <g>
          {ann.points.length === 1 && !isDraft ? (
            <circle cx={hx} cy={hy} r={ann.width / 2} fill={ann.color} fillOpacity={ann.opacity} {...common} />
          ) : ann.points.length === 1 ? null : (
            <>
              <polyline
                points={ann.points
                  .map(([u, v]) => {
                    const p = pageToDisplay(rotation, u, v);
                    return `${p.x * page.widthPt},${p.y * page.heightPt}`;
                  })
                  .join(" ")}
                fill="none"
                stroke={ann.color}
                strokeWidth={ann.width}
                strokeOpacity={ann.opacity}
                strokeLinecap={ann.type === "highlight" ? "butt" : "round"}
                strokeLinejoin="round"
                {...common}
              />
              <polyline
                points={ann.points
                  .map(([u, v]) => {
                    const p = pageToDisplay(rotation, u, v);
                    return `${p.x * page.widthPt},${p.y * page.heightPt}`;
                  })
                  .join(" ")}
                fill="none"
                stroke="transparent"
                strokeWidth={Math.max(ann.width, 10 / scale)}
                strokeLinecap="round"
                strokeLinejoin="round"
                {...common}
              />
            </>
          )}
          {selected ? (
            <rect
              {...pathBounds(ann, page, rotation)}
              fill="none"
              stroke="#FF6B6B"
              strokeWidth={outline}
              strokeDasharray={`${3 / scale} ${3 / scale}`}
              pointerEvents="none"
            />
          ) : null}
        </g>
      );
    }
    case "rect":
    case "ellipse": {
      const box = boxToDisplay(rotation, ann);
      const x = box.x * page.widthPt;
      const y = box.y * page.heightPt;
      const w = box.w * page.widthPt;
      const h = box.h * page.heightPt;
      return (
        <g>
          {ann.type === "rect" ? (
            <>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={ann.fill ? ann.color : "none"}
                fillOpacity={ann.fill ? ann.opacity : undefined}
                stroke={ann.width > 0 ? ann.color : "none"}
                strokeWidth={ann.width}
                strokeOpacity={ann.width > 0 ? ann.opacity : undefined}
                {...common}
              />
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill="transparent"
                stroke="transparent"
                strokeWidth={Math.max(ann.width, 10 / scale)}
                {...common}
              />
            </>
          ) : (
            <>
              <ellipse
                cx={x + w / 2}
                cy={y + h / 2}
                rx={Math.max(0.5, w / 2)}
                ry={Math.max(0.5, h / 2)}
                fill={ann.fill ? ann.color : "none"}
                fillOpacity={ann.fill ? ann.opacity : undefined}
                stroke={ann.width > 0 ? ann.color : "none"}
                strokeWidth={ann.width}
                strokeOpacity={ann.width > 0 ? ann.opacity : undefined}
                {...common}
              />
              <ellipse
                cx={x + w / 2}
                cy={y + h / 2}
                rx={Math.max(0.5, w / 2)}
                ry={Math.max(0.5, h / 2)}
                fill="transparent"
                stroke="transparent"
                strokeWidth={Math.max(ann.width, 10 / scale)}
                {...common}
              />
            </>
          )}
          {selected ? (
            <SelectionHandles
              corners={[
                [x, y],
                [x + w, y],
                [x, y + h],
                [x + w, y + h],
              ]}
              size={handle}
              onHandleDown={(corner, event) => onHandleDown(ann, corner, event)}
            />
          ) : null}
        </g>
      );
    }
    case "line":
    case "arrow": {
      const p1 = pageToDisplay(rotation, ann.x1, ann.y1);
      const p2 = pageToDisplay(rotation, ann.x2, ann.y2);
      const x1 = p1.x * page.widthPt;
      const y1 = p1.y * page.heightPt;
      const x2 = p2.x * page.widthPt;
      const y2 = p2.y * page.heightPt;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = Math.min(14, Math.max(6, ann.width * 4));
      const spread = Math.PI / 7;
      return (
        <g>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={ann.color}
            strokeWidth={ann.width}
            strokeOpacity={ann.opacity}
            strokeLinecap="round"
            {...common}
          />
          {ann.type === "arrow" ? (
            <>
              <line
                x1={x2}
                y1={y2}
                x2={x2 + head * Math.cos(angle + Math.PI - spread)}
                y2={y2 + head * Math.sin(angle + Math.PI - spread)}
                stroke={ann.color}
                strokeWidth={ann.width}
                strokeOpacity={ann.opacity}
                strokeLinecap="round"
                pointerEvents="none"
              />
              <line
                x1={x2}
                y1={y2}
                x2={x2 + head * Math.cos(angle + Math.PI + spread)}
                y2={y2 + head * Math.sin(angle + Math.PI + spread)}
                stroke={ann.color}
                strokeWidth={ann.width}
                strokeOpacity={ann.opacity}
                strokeLinecap="round"
                pointerEvents="none"
              />
            </>
          ) : null}
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="transparent"
            strokeWidth={Math.max(ann.width, 10 / scale)}
            strokeLinecap="round"
            {...common}
          />
          {selected ? (
            <SelectionHandles
              corners={[
                [x1, y1],
                [x2, y2],
              ]}
              size={handle}
              onHandleDown={(corner, event) => onHandleDown(ann, corner, event)}
            />
          ) : null}
        </g>
      );
    }
    case "image": {
      const box = boxToDisplay(rotation, ann);
      const x = box.x * page.widthPt;
      const y = box.y * page.heightPt;
      const w = box.w * page.widthPt;
      const h = box.h * page.heightPt;
      const delta = rotation - ann.rot;
      const cx = x + w / 2;
      const cy = y + h / 2;
      return (
        <g>
          <g transform={delta ? `rotate(${delta} ${cx} ${cy})` : undefined}>
            <image
              href={ann.dataUrl}
              x={x}
              y={y}
              width={w}
              height={h}
              opacity={ann.opacity}
              preserveAspectRatio="none"
              {...common}
            />
          </g>
          {selected ? (
            <SelectionHandles
              corners={[
                [x, y],
                [x + w, y],
                [x, y + h],
                [x + w, y + h],
              ]}
              size={handle}
              onHandleDown={(corner, event) => onHandleDown(ann, corner, event)}
            />
          ) : null}
        </g>
      );
    }
    case "text": {
      const anchor = pageToDisplay(rotation, ann.x, ann.y);
      const x = anchor.x * page.widthPt;
      const yTop = anchor.y * page.heightPt;
      const delta = rotation - ann.rot;
      const box = textBoxPt(ann);
      const lines = ann.text.split("\n");
      const baseline0 = yTop + ann.fontSize * ASCENT;
      return (
        <g transform={delta ? `rotate(${delta} ${x} ${baseline0})` : undefined}>
          <rect x={x} y={yTop} width={box.w} height={box.h} fill="transparent" {...common} />
          {lines.map((line, index) => (
            <text
              key={index}
              x={x}
              y={baseline0 + index * ann.fontSize * LINE_HEIGHT}
              fill={ann.color}
              fillOpacity={ann.opacity}
              fontSize={ann.fontSize}
              fontFamily="Helvetica, Arial, sans-serif"
              style={{ pointerEvents: "none", whiteSpace: "pre" }}
            >
              {line || " "}
            </text>
          ))}
          {selected ? (
            <rect
              x={x}
              y={yTop}
              width={box.w}
              height={box.h}
              fill="none"
              stroke="#FF6B6B"
              strokeWidth={outline}
              strokeDasharray={`${3 / scale} ${3 / scale}`}
              pointerEvents="none"
            />
          ) : null}
        </g>
      );
    }
  }
}

function pathBounds(
  ann: PathAnnotation,
  page: EditorPage,
  rotation: Rotation
): { x: number; y: number; w: number; h: number } {
  const mapped = ann.points.map(([u, v]) => pageToDisplay(rotation, u, v));
  const xs = mapped.map((p) => p.x * page.widthPt);
  const ys = mapped.map((p) => p.y * page.heightPt);
  const x = Math.min(...xs) - ann.width / 2;
  const y = Math.min(...ys) - ann.width / 2;
  return {
    x,
    y,
    w: Math.max(...xs) - Math.min(...xs) + ann.width,
    h: Math.max(...ys) - Math.min(...ys) + ann.width,
  };
}

function SelectionHandles({
  corners,
  size,
  onHandleDown,
}: {
  corners: Array<[number, number]>;
  size: number;
  onHandleDown: (corner: number, event: React.PointerEvent) => void;
}) {
  return (
    <>
      {corners.map(([x, y], corner) => (
        <rect
          key={corner}
          x={x - size / 2}
          y={y - size / 2}
          width={size}
          height={size}
          rx={size / 4}
          fill="#FF6B6B"
          stroke="#fff"
          strokeWidth={1}
          style={{ cursor: corner % 2 === 0 ? "nwse-resize" : "nesw-resize" }}
          onPointerDown={(event) => onHandleDown(corner, event)}
        />
      ))}
    </>
  );
}

function TextEditor({
  ann,
  page,
  rotation,
  scale,
  value,
  onChange,
  onCommit,
  inputRef,
}: {
  ann: TextAnnotation;
  page: EditorPage;
  rotation: Rotation;
  scale: number;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const disp = displaySize(page, rotation);
  const anchor = pageToDisplay(rotation, ann.x, ann.y);
  const delta = rotation - ann.rot;
  const fontSizePx = ann.fontSize * scale;
  const lineHeight = LINE_HEIGHT * fontSizePx;
  const estimatedWidth = Math.max(80, (measurePt(value || "M", ann.fontSize) + 12) * scale);
  const estimatedHeight = Math.max(lineHeight + 4, value.split("\n").length * lineHeight + 4);
  return (
    <textarea
      ref={inputRef}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onCommit}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCommit();
        }
      }}
      spellCheck={false}
      className="absolute z-20 resize-none rounded-sm bg-background/85 p-0 text-foreground outline-dashed outline-1 outline-offset-1 outline-[#FF6B6B]"
      style={{
        left: (anchor.x / disp.width) * 100 + "%",
        top: (anchor.y / disp.height) * 100 + "%",
        width: estimatedWidth,
        height: estimatedHeight,
        fontSize: fontSizePx,
        lineHeight: `${lineHeight}px`,
        fontFamily: "Helvetica, Arial, sans-serif",
        color: ann.color || "currentColor",
        opacity: ann.opacity,
        transform: delta ? `rotate(${delta}deg)` : undefined,
        transformOrigin: "top left",
      }}
    />
  );
}
