"use client";

import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ArrowUpDown,
  Copy,
  FilePlus2,
  RotateCcw,
  RotateCw,
  Scissors,
  SquarePlus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatSize } from "@/lib/utils/files";
import type {
  Annotation,
  EditorDoc,
  EditorPage,
  EditorStyle,
  WatermarkOptions,
} from "@/lib/pdf-editor/types";
import type { EditorTool } from "./tools";

const SWATCHES = [
  "#1F2937",
  "#FF6B6B",
  "#0B4FB4",
  "#0F7B4A",
  "#B4231F",
  "#FFE066",
  "#FFFFFF",
];

function PanelSection({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="border-b border-border px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function OrganizePanel({
  pages,
  selectedCount,
  hasSelection,
  canExtract,
  docs,
  onRotate,
  onDuplicate,
  onDelete,
  onMoveToStart,
  onMoveToEnd,
  onReverse,
  onBlank,
  onExtract,
  onAddFiles,
  onSelectAll,
  onSelectNone,
  watermark,
  onWatermarkChange,
}: {
  pages: EditorPage[];
  selectedCount: number;
  hasSelection: boolean;
  canExtract: boolean;
  docs: EditorDoc[];
  onRotate: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveToStart: () => void;
  onMoveToEnd: () => void;
  onReverse: () => void;
  onBlank: () => void;
  onExtract: () => void;
  onAddFiles: (files: File[]) => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  watermark: WatermarkOptions;
  onWatermarkChange: (update: Partial<WatermarkOptions>) => void;
}) {
  const [openWatermark, setOpenWatermark] = useState(false);
  const [openDocs, setOpenDocs] = useState(false);

  const action = (label: string, icon: React.ElementType, onClick: () => void, disabled = false) => {
    const Icon = icon;
    return (
      <Button variant="outline" size="sm" className="justify-start gap-2" disabled={disabled} onClick={onClick}>
        <Icon className="size-3.5" />
        {label}
      </Button>
    );
  };

  return (
    <>
      <PanelSection
        title="Arrange"
        action={
          <span className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={onSelectAll}
              className="text-[#FF6B6B] hover:underline"
            >
              All
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              type="button"
              onClick={onSelectNone}
              className="text-[#FF6B6B] hover:underline"
            >
              Clear
            </button>
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {action("Turn left", RotateCcw, () => onRotate(-1), !hasSelection)}
          {action("Turn right", RotateCw, () => onRotate(1), !hasSelection)}
          {action("Copy", Copy, onDuplicate, !hasSelection)}
          {action("Remove", Trash2, onDelete, !hasSelection)}
          {action("To front", ArrowUpToLine, onMoveToStart, !hasSelection)}
          {action("To back", ArrowDownToLine, onMoveToEnd, !hasSelection)}
          {action("Flip order", ArrowUpDown, onReverse)}
          {action("Add blank", SquarePlus, onBlank)}
          {action("Save selection", Scissors, onExtract, !canExtract)}
        </div>
        <p className="mt-2.5 text-[11px] leading-4 text-muted-foreground">
          {hasSelection
            ? `${selectedCount} selected — actions apply to them.`
            : "Drag cards to rearrange · double-click to mark up."}
        </p>
      </PanelSection>

      <Collapsible open={openWatermark} onOpenChange={setOpenWatermark}>
        <div className="border-b border-border">
          <CollapsibleTrigger className="flex w-full items-center gap-1.5 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground">
            {openWatermark ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            Watermark
            <span className="ml-auto font-mono text-[9px] font-normal normal-case tracking-normal text-muted-foreground">
              stamped on export
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-3 px-4 pb-4">
              <Input
                value={watermark.text}
                onChange={(event) => onWatermarkChange({ text: event.target.value })}
                placeholder="Watermark text"
                className="h-8 text-xs"
              />
              <WatermarkPreview watermark={watermark} />
              <div className="flex gap-2">
                <label className="flex-1 space-y-1">
                  <span className="text-[11px] text-muted-foreground">Size</span>
                  <Input
                    type="number"
                    min={4}
                    max={200}
                    value={watermark.size}
                    onChange={(event) => onWatermarkChange({ size: Number(event.target.value) || 12 })}
                    className="h-8 text-xs"
                  />
                </label>
                <label className="flex-1 space-y-1">
                  <span className="text-[11px] text-muted-foreground">Angle</span>
                  <Input
                    type="number"
                    min={-90}
                    max={90}
                    value={watermark.angle}
                    onChange={(event) => onWatermarkChange({ angle: Number(event.target.value) || 0 })}
                    className="h-8 text-xs"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-muted-foreground">Where</span>
                <Select
                  value={watermark.position}
                  onValueChange={(value) => {
                    if (value) onWatermarkChange({ position: value as WatermarkOptions["position"] });
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        "diagonal-center",
                        "top-left",
                        "top-center",
                        "top-right",
                        "bottom-left",
                        "bottom-center",
                        "bottom-right",
                      ] as const
                    ).map((position) => (
                      <SelectItem key={position} value={position}>
                        {position
                          .split("-")
                          .map((part) => part[0].toUpperCase() + part.slice(1))
                          .join(" · ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  {["#8A8A8A", "#FF6B6B", "#1F2937", "#0B4FB4"].map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Watermark color ${color}`}
                      onClick={() => onWatermarkChange({ color })}
                      className={cn(
                        "size-5 rounded-full transition-transform",
                        watermark.color === color
                          ? "scale-110 ring-2 ring-[#FF6B6B] ring-offset-2 ring-offset-background"
                          : ""
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <label className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  Fade
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={Math.round(watermark.opacity * 100)}
                    onChange={(event) =>
                      onWatermarkChange({ opacity: Number(event.target.value) / 100 })
                    }
                    className="w-24 accent-[#FF6B6B]"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Checkbox
                  checked={watermark.skipFirst}
                  onCheckedChange={(checked) => onWatermarkChange({ skipFirst: checked === true })}
                />
                Skip the cover page
              </label>
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>

      <Collapsible open={openDocs} onOpenChange={setOpenDocs}>
        <div className="border-b border-border">
          <CollapsibleTrigger className="flex w-full items-center gap-1.5 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground">
            {openDocs ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            Sources
            <span className="ml-auto rounded bg-muted px-1.5 font-mono text-[9px] font-normal normal-case tracking-normal">
              {docs.length}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-2 px-4 pb-4">
              {docs.map((doc) => {
                const count = pages.filter((page) => page.docId === doc.id).length;
                return (
                  <div key={doc.id} className="rounded-md bg-muted/60 px-2.5 py-2">
                    <p className="break-all text-xs font-medium leading-4">{doc.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {count} {count === 1 ? "page" : "pages"} · {formatSize(doc.bytes.length)}
                    </p>
                  </div>
                );
              })}
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center gap-2"
                onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.multiple = true;
                  input.accept = "application/pdf,image/*";
                  input.onchange = () => onAddFiles(Array.from(input.files ?? []));
                  input.click();
                }}
              >
                <FilePlus2 className="size-3.5" />
                Add more files
              </Button>
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>
    </>
  );
}

const TYPE_LABEL: Record<Annotation["type"], string> = {
  path: "Pen",
  highlight: "Highlight",
  rect: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
  arrow: "Arrow",
  text: "Text",
  image: "Image",
};

const PREVIEW_W = 60;
const PREVIEW_H = 84; // A4 proportions, 1 unit = 10pt

/**
 * Mini page preview mirroring the watermark math used at export, so the
 * stamp is visible in the editor instead of only appearing in the file.
 */
function WatermarkPreview({ watermark }: { watermark: WatermarkOptions }) {
  const text = watermark.text || "Watermark";
  const size = Math.max(4, watermark.size) / 10;
  const margin = Math.max(0, watermark.margin) / 10;
  const [vertical, horizontal] = watermark.position.split("-") as [
    "top" | "bottom" | "diagonal",
    string,
  ];
  const approxWidth = text.length * size * 0.55;
  let x: number;
  let y: number;
  let anchor: "start" | "middle" | "end" = "start";
  if (vertical === "diagonal") {
    x = PREVIEW_W / 2;
    y = PREVIEW_H / 2;
    anchor = "middle";
  } else {
    x =
      horizontal === "left"
        ? margin
        : horizontal === "right"
          ? PREVIEW_W - margin
          : PREVIEW_W / 2;
    anchor = horizontal === "left" ? "start" : horizontal === "right" ? "end" : "middle";
    y = vertical === "top" ? margin + size : PREVIEW_H - margin;
  }
  return (
    <div className="overflow-hidden rounded-md border border-border/60 bg-muted/40 p-2">
      <svg viewBox={`0 0 ${PREVIEW_W} ${PREVIEW_H}`} className="mx-auto block h-40 w-auto">
        <rect width={PREVIEW_W} height={PREVIEW_H} rx={2} className="fill-background" />
        <g transform={`rotate(${-(watermark.angle || 0)} ${x} ${y})`}>
          <text
            x={x}
            y={y}
            fontSize={size}
            textAnchor={anchor}
            fill={watermark.color}
            fillOpacity={watermark.opacity}
            fontFamily="Helvetica, Arial, sans-serif"
          >
            {text}
          </text>
        </g>
      </svg>
      <p className="mt-1.5 text-center text-[10px] leading-3 text-muted-foreground">
        {watermark.skipFirst ? "Every page except the cover" : "Every page"} · approx.
        {` ${watermark.size}pt`}
      </p>
    </div>
  );
}

export function AnnotatePanel({
  tool,
  onToolChange,
  style,
  onStyleChange,
  annotations,
  selected,
  onSelect,
  onDeleteSelected,
  onDuplicateSelected,
}: {
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  style: EditorStyle;
  onStyleChange: (update: Partial<EditorStyle>) => void;
  annotations: Annotation[];
  selected: Annotation | null;
  onSelect: (id: string | null) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
}) {
  return (
    <>
      <PanelSection
        title={selected ? "Editing selection" : "Brush"}
        action={
          selected ? (
            <span className="flex items-center gap-1.5 text-[11px]">
              <button type="button" onClick={onDuplicateSelected} className="text-[#FF6B6B] hover:underline">
                Copy
              </button>
              <span className="text-muted-foreground">/</span>
              <button type="button" onClick={onDeleteSelected} className="text-[#FF6B6B] hover:underline">
                Remove
              </button>
            </span>
          ) : undefined
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            {SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Color ${color}`}
                title={color}
                onClick={() => onStyleChange({ color })}
                className={cn(
                  "size-5.5 rounded-md transition-transform",
                  style.color.toLowerCase() === color.toLowerCase()
                    ? "scale-110 ring-2 ring-[#FF6B6B] ring-offset-2 ring-offset-background"
                    : ""
                )}
                style={{ backgroundColor: color }}
              />
            ))}
            <Input
              value={style.color}
              onChange={(event) => onStyleChange({ color: event.target.value })}
              className="ml-auto h-7 w-24 font-mono text-[11px]"
              aria-label="Color hex"
            />
          </div>
          <label className="block space-y-1">
            <span className="flex items-center justify-between text-[11px] text-muted-foreground">
              Width
              <span className="font-mono text-foreground/80">{style.strokeWidth}pt</span>
            </span>
            <input
              type="range"
              min={1}
              max={24}
              step={1}
              value={style.strokeWidth}
              onChange={(event) => onStyleChange({ strokeWidth: Number(event.target.value) })}
              className="w-full accent-[#FF6B6B]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex items-center justify-between text-[11px] text-muted-foreground">
              Opacity
              <span className="font-mono text-foreground/80">{Math.round(style.opacity * 100)}%</span>
            </span>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={Math.round(style.opacity * 100)}
              onChange={(event) => onStyleChange({ opacity: Number(event.target.value) / 100 })}
              className="w-full accent-[#FF6B6B]"
            />
          </label>
          {tool === "text" || selected?.type === "text" ? (
            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] text-muted-foreground">
                Text size
                <span className="font-mono text-foreground/80">{style.fontSize}pt</span>
              </span>
              <input
                type="range"
                min={8}
                max={72}
                step={1}
                value={selected?.type === "text" ? selected.fontSize : style.fontSize}
                onChange={(event) => onStyleChange({ fontSize: Number(event.target.value) })}
                className="w-full accent-[#FF6B6B]"
              />
            </label>
          ) : null}
        </div>
      </PanelSection>

      <PanelSection title={`On this page (${annotations.length})`}>
        {annotations.length === 0 ? (
          <p className="text-[11px] leading-4 text-muted-foreground">
            Pick a tool from the left rail and drag on the page. Markup is flattened into
            the exported file.
          </p>
        ) : (
          <ul className="space-y-1">
            {annotations.map((ann) => (
              <li key={ann.id}>
                <button
                  type="button"
                  onClick={() => onSelect(ann.id === selected?.id ? null : ann.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    ann.id === selected?.id ? "bg-primary/10 text-foreground" : "hover:bg-accent/60"
                  )}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full border border-border/60"
                    style={{ backgroundColor: ann.color }}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {ann.type === "text" ? ann.text.split("\n")[0] : TYPE_LABEL[ann.type]}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {TYPE_LABEL[ann.type]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>

      <PanelSection title="Shortcuts">
        <p className="text-[11px] leading-4 text-muted-foreground">
          <span className="font-mono text-foreground/70">V P H T L A R O I S E</span> switch
          tools · <span className="font-mono text-foreground/70">Del</span> removes the
          selection · double-click text to rewrite it.
        </p>
      </PanelSection>
    </>
  );
}
