"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Upload,
  X,
} from "lucide-react";
import type { BinaryValue, PortDef, Value } from "@/lib/types";
import { isBinary } from "@/lib/engine/values";
import { useFiles } from "@/lib/hooks/useFiles";
import {
  acceptForType,
  fileMatchesPort,
  fileToStored,
  formatSize,
  storedToValue,
} from "@/lib/utils/files";
import { isListPort, portTypeLabel } from "@/lib/utils/ports";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

export function FileInput({
  port,
  value,
  onChange,
  disabled,
}: {
  port: PortDef;
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const { files } = useFiles();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = isListPort(port.type);

  const items: BinaryValue[] = list
    ? Array.isArray(value)
      ? value.filter(isBinary)
      : []
    : isBinary(value)
      ? [value]
      : [];

  const emit = (next: BinaryValue[]) => {
    if (list) onChange(next as Value);
    else onChange((next[0] ?? undefined) as Value);
  };

  const addFiles = async (selected: FileList | File[]) => {
    setError(null);
    const added: BinaryValue[] = [];
    for (const file of Array.from(selected)) {
      const stored = await fileToStored(file);
      if (!fileMatchesPort(stored, port.type)) {
        setError(
          t("runner.wrongType", {
            name: file.name,
            type: portTypeLabel(port.type),
          })
        );
        continue;
      }
      added.push(storedToValue(stored));
    }
    if (!added.length) return;
    emit(list ? [...items, ...added] : [added[0]]);
  };

  const moveItem = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
      return;
    }
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    emit(next);
  };

  const compatibleFiles = files.filter((file) => fileMatchesPort(file, port.type));
  const label = portTypeLabel(port.type);
  const placeholder = list
    ? t("runner.dropFiles")
    : t("runner.dropFile");

  return (
    <div className="space-y-2.5">
      <div
        role="button"
        tabIndex={0}
        aria-label={t("tools.pickFile")}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && event.dataTransfer.files?.length) {
            void addFiles(event.dataTransfer.files);
          }
        }}
        className={cn(
          "group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-muted/20 px-5 py-6 text-center transition-all hover:border-foreground/30 hover:bg-muted/40 sm:flex-row sm:justify-start sm:text-left",
          dragging && "border-primary bg-primary/5 scale-[0.99]",
          disabled && "pointer-events-none opacity-50"
        )}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 transition-transform group-hover:scale-105 dark:text-rose-400">
          <Upload className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm font-medium">{placeholder}</span>
          <span className="text-xs text-muted-foreground">
            {label}
            {list ? ` · ${t("runner.multipleFiles")}` : ""}
          </span>
        </span>
        <span className="hidden shrink-0 items-center rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm transition-colors group-hover:bg-accent sm:inline-flex">
          Browse
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={acceptForType(port.type)}
          multiple={list}
          className="hidden"
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {compatibleFiles.length ? (
        <div className="flex items-center gap-2">
          <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
          <Select
            value=""
            disabled={disabled}
            onValueChange={(selectedId) => {
              if (!selectedId) return;
              const stored = compatibleFiles.find((file) => file.id === selectedId);
              if (!stored) return;
              const next = storedToValue(stored);
              emit(list ? [...items, next] : [next]);
            }}
          >
            <SelectTrigger className="h-10 w-full rounded-lg bg-background text-sm">
              <SelectValue placeholder={t("runner.chooseFile")} />
            </SelectTrigger>
            <SelectContent>
              {compatibleFiles.map((file) => (
                <SelectItem key={file.id} value={file.id}>
                  {file.name} ({formatSize(file.size)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {items.length ? (
        <ul className="space-y-1.5">
          {items.map((item, index) => {
            const canDrag = list && items.length > 1 && !disabled;
            return (
              <li
                key={`${item.name}-${index}`}
                draggable={canDrag}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => {
                  if (!canDrag || dragIndex === null) return;
                  event.preventDefault();
                  setDragOverIndex(index);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === index) setDragOverIndex(null);
                }}
                onDrop={(event) => {
                  if (!canDrag || dragIndex === null) return;
                  event.preventDefault();
                  moveItem(dragIndex, index);
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={cn(
                  "flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-2 transition-colors",
                  canDrag && "cursor-grab active:cursor-grabbing",
                  dragOverIndex === index && dragIndex !== index && "border-primary bg-primary/5"
                )}
              >
                {canDrag ? (
                  <GripVertical className="size-3.5 shrink-0 text-muted-foreground/70" />
                ) : null}
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                  {item.kind === "image" ? (
                    <ImageIcon className="size-3.5" />
                  ) : (
                    <FileText className="size-3.5" />
                  )}
                </span>
                <span
                  className="min-w-0 flex-1 truncate text-xs font-medium"
                  title={item.name}
                >
                  {item.name}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {formatSize(item.bytes.length)}
                </span>
                {list && items.length > 1 ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={disabled || index === 0}
                      aria-label={t("tools.moveUp")}
                      onClick={() => moveItem(index, index - 1)}
                    >
                      <ChevronUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={disabled || index === items.length - 1}
                      aria-label={t("tools.moveDown")}
                      onClick={() => moveItem(index, index + 1)}
                    >
                      <ChevronDown />
                    </Button>
                  </>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={disabled}
                  aria-label={t("tools.remove")}
                  onClick={() => emit(items.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
