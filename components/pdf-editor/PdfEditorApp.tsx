"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  Download,
  FolderOpen,
  LoaderCircle,
  Redo2,
  Save,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadBytes } from "@/lib/utils/download";
import { baseName } from "@/lib/utils/text";
import { uid } from "@/lib/utils/id";
import { getStorage } from "@/lib/storage";
import { PDFDocument } from "pdf-lib";
import {
  DEFAULT_STYLE,
  DEFAULT_WATERMARK,
} from "@/lib/pdf-editor/types";
import type {
  Annotation,
  AnnotationMap,
  EditorDoc,
  EditorMode,
  EditorPage,
  EditorSnapshot,
  EditorStyle,
  WatermarkOptions,
} from "@/lib/pdf-editor/types";
import {
  deletePages,
  duplicatePages,
  extractionPlan,
  insertBlankPage,
  movePages,
  pushHistory,
  redoHistory,
  reversePages,
  rotatePages,
  undoHistory,
  type HistoryState,
} from "@/lib/pdf-editor/ops";
import { pageRotation } from "@/lib/pdf-editor/geometry";
import { buildEditorPdf } from "@/lib/pdf-editor/export";
import { loadEditorFiles } from "@/lib/pdf-editor/load";
import { OrganizeView } from "./OrganizeView";
import { AnnotateView } from "./AnnotateView";
import { AnnotatePanel, OrganizePanel } from "./panels";
import { SignaturePad } from "./SignaturePad";
import { TOOLS, type EditorTool } from "./tools";
import type { LineAnnotation } from "@/lib/pdf-editor/types";

const A4 = { widthPt: 595.28, heightPt: 841.89 };

const EMPTY_HISTORY: HistoryState = {
  past: [],
  present: { pages: [], annotations: {} },
  future: [],
};

export function PdfEditorApp() {
  const [history, setHistory] = useState<HistoryState>(EMPTY_HISTORY);
  const [docs, setDocs] = useState<Record<string, EditorDoc>>({});
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const anchorRef = useRef<string | null>(null);
  const [mode, setMode] = useState<EditorMode>("organize");
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [tool, setTool] = useState<EditorTool>("select");
  const [style, setStyle] = useState<EditorStyle>(DEFAULT_STYLE);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [watermark, setWatermark] = useState<WatermarkOptions>(DEFAULT_WATERMARK);
  const [busy, setBusy] = useState<"export" | "save" | null>(null);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const present = history.present;
  const pages = present.pages;
  const annotations = present.annotations;

  const commit = useCallback((snapshot: EditorSnapshot) => {
    setHistory((current) => pushHistory(current, snapshot));
  }, []);

  const checkpoint = useCallback(() => {
    setHistory((current) => pushHistory(current, current.present));
  }, []);

  const replacePresent = useCallback((snapshot: EditorSnapshot) => {
    setHistory((current) => ({ ...current, present: snapshot }));
  }, []);

  const undo = useCallback(() => setHistory((current) => undoHistory(current)), []);
  const redo = useCallback(() => setHistory((current) => redoHistory(current)), []);

  /** Start over: drop the current working set and load a fresh file. */
  const replaceWithFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      try {
        const result = await loadEditorFiles(files);
        if (!result.docs.length) {
          for (const error of result.errors) toast.error(error);
          if (!result.errors.length) toast.error("Nothing to load — pick a PDF or image");
          return;
        }
        setDocs(() => {
          const next: Record<string, EditorDoc> = {};
          for (const doc of result.docs) next[doc.id] = doc;
          return next;
        });
        commit({ pages: result.pages, annotations: {} });
        setSelected(new Set(result.pages.map((page) => page.id)));
        setMode("organize");
        setEditingPageId(null);
        setSelectedAnnId(null);
        for (const error of result.errors) toast.error(error);
        if (result.pages.length && !result.errors.length) {
          toast.success(`Loaded ${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"}`);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not read that file");
      }
    },
    [commit]
  );

  // ------------------------------------------------------------ file intake
  const addFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      try {
        const result = await loadEditorFiles(files);
        if (result.docs.length) {
          setDocs((current) => {
            const next = { ...current };
            for (const doc of result.docs) next[doc.id] = doc;
            return next;
          });
          const snapshot: EditorSnapshot = {
            pages: [...present.pages, ...result.pages],
            annotations: present.annotations,
          };
          commit(snapshot);
          const docIds = new Set(result.docs.map((doc) => doc.id));
          setSelected(new Set(result.pages.filter((page) => docIds.has(page.docId ?? "")).map((page) => page.id)));
          if (mode === "annotate") setMode("organize");
        }
        for (const error of result.errors) toast.error(error);
        if (result.pages.length && !result.errors.length) {
          toast.success(`Added ${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"}`);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not read those files");
      }
    },
    [present.pages, present.annotations, commit, mode]
  );

  // -------------------------------------------------------------- shortcuts
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (mode === "organize") {
        if (key === "delete" || key === "backspace") {
          if (selected.size) {
            event.preventDefault();
            const result = deletePages(pages, selected, annotations);
            commit({ pages: result.pages, annotations: result.annotations });
            setSelected(new Set());
          }
          return;
        }
        if (mod && key === "a") {
          event.preventDefault();
          setSelected(new Set(pages.map((page) => page.id)));
          return;
        }
        if (key === "escape") {
          setSelected(new Set());
        }
        return;
      }

      // Annotate mode
      if (key === "delete" || key === "backspace") {
        if (selectedAnnId && editingPageId) {
          event.preventDefault();
          const list = annotations[editingPageId] ?? [];
          const nextList = list.filter((item) => item.id !== selectedAnnId);
          const nextAnnotations = { ...annotations, [editingPageId]: nextList };
          commit({ pages, annotations: nextAnnotations });
          setSelectedAnnId(null);
        }
        return;
      }
      if (key === "escape") {
        if (selectedAnnId) setSelectedAnnId(null);
        else setMode("organize");
        return;
      }
      if (event.key === "=" || event.key === "+") {
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          setZoom((current) => Math.min(3, current + 0.25));
        }
        return;
      }
      if (!mod) {
        const def = TOOLS.find((item) => item.key === key);
        if (def) setTool(def.id);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [mode, selected, selectedAnnId, editingPageId, pages, annotations, commit, undo, redo]);

  // Warn before losing work on reload; also accept pasted image files.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (pages.length) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const pasteHandler = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      void addFiles(files);
    };
    window.addEventListener("beforeunload", handler);
    window.addEventListener("paste", pasteHandler);
    return () => {
      window.removeEventListener("beforeunload", handler);
      window.removeEventListener("paste", pasteHandler);
    };
  }, [pages.length, addFiles]);

  // ---------------------------------------------------------- organize ops
  const withPages = (next: EditorPage[], nextAnnotations?: AnnotationMap) => {
    commit({ pages: next, annotations: nextAnnotations ?? annotations });
  };

  const organizeRotate = (direction: -1 | 1) => {
    if (!selected.size) return;
    withPages(rotatePages(pages, selected, direction));
  };

  const organizeDuplicate = () => {
    if (!selected.size) return;
    const result = duplicatePages(pages, selected, annotations);
    commit(result);
    setSelected(new Set(result.addedIds));
  };

  const organizeDelete = () => {
    if (!selected.size) return;
    const result = deletePages(pages, selected, annotations);
    commit(result);
    setSelected(new Set());
  };

  const organizeMoveToStart = () => {
    if (!selected.size) return;
    withPages(movePages(pages, selected, 0, "before"));
  };

  const organizeMoveToEnd = () => {
    if (!selected.size) return;
    const restCount = pages.filter((page) => !selected.has(page.id)).length;
    withPages(movePages(pages, selected, restCount, "before"));
  };

  const organizeReverse = () => {
    withPages(reversePages(pages));
    setSelected(new Set());
  };

  const organizeBlank = () => {
    const lastSelected = pages.filter((page) => selected.has(page.id)).pop();
    const size = lastSelected
      ? { widthPt: lastSelected.widthPt, heightPt: lastSelected.heightPt }
      : A4;
    const result = insertBlankPage(pages, lastSelected?.id ?? null, size);
    withPages(result.pages);
    setSelected(new Set([result.page.id]));
  };

  const organizeExtract = async () => {
    if (!selected.size) return;
    const plan = extractionPlan(pages, selected);
    if (!plan.length) {
      toast.error("Select source pages (not blank pages) to extract");
      return;
    }
    try {
      const out = await PDFDocument.create();
      const byDoc = new Map<string, PDFDocument>();
      for (const item of plan) {
        if (!item.docId) continue;
        let source = byDoc.get(item.docId);
        if (!source) {
          const doc = docs[item.docId];
          if (!doc) throw new Error("Source document is missing — reload the file and try again");
          source = await PDFDocument.load(doc.bytes, { ignoreEncryption: true, updateMetadata: false });
          byDoc.set(item.docId, source);
        }
        const [copied] = await out.copyPages(source, [item.index]);
        out.addPage(copied);
      }
      const bytes = await out.save({ useObjectStreams: true });
      const name = `${baseName(firstDocName())}-extract.pdf`;
      downloadBytes(bytes, name, "application/pdf");
      toast.success(`Extracted ${plan.length} ${plan.length === 1 ? "page" : "pages"} → ${name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not extract those pages");
    }
  };

  const firstDocName = () => {
    for (const page of pages) {
      if (page.docId) return docs[page.docId]?.name ?? "document";
    }
    return "document";
  };

  // ---------------------------------------------------------- annotate mode
  const editingIndex = editingPageId ? pages.findIndex((page) => page.id === editingPageId) : -1;
  const editingPage = editingIndex >= 0 ? pages[editingIndex] : null;
  const editingDoc = editingPage?.docId ? docs[editingPage.docId] : undefined;
  const pageAnnotations = useMemo(
    () => (editingPageId ? annotations[editingPageId] ?? [] : []),
    [annotations, editingPageId]
  );

  const setPageAnnotations = (nextList: Annotation[], opts?: { commit?: boolean }) => {
    if (!editingPageId) return;
    const nextAnnotations = { ...annotations, [editingPageId]: nextList };
    const snapshot = { pages, annotations: nextAnnotations };
    if (opts?.commit) commit(snapshot);
    else replacePresent(snapshot);
  };

  const updateSelectedStyle = (update: Partial<EditorStyle>) => {
    setStyle((current) => ({ ...current, ...update }));
    if (selectedAnnId && editingPageId) {
      const list = annotations[editingPageId] ?? [];
      let changed = false;
      const nextList = list.map((item) => {
        if (item.id !== selectedAnnId) return item;
        const next = applyStyle(item, update);
        if (next === item) return item;
        changed = true;
        return next;
      });
      if (changed) setPageAnnotations(nextList, { commit: true });
    }
  };

  const duplicateSelectedAnnotation = () => {
    if (!selectedAnnId || !editingPageId) return;
    const list = annotations[editingPageId] ?? [];
    const source = list.find((item) => item.id === selectedAnnId);
    if (!source) return;
    let copy: Annotation;
    switch (source.type) {
      case "line":
      case "arrow":
        copy = {
          ...source,
          id: uid(),
          x1: source.x1 + 0.02,
          y1: source.y1 + 0.02,
          x2: source.x2 + 0.02,
          y2: source.y2 + 0.02,
        };
        break;
      case "path":
      case "highlight":
        copy = {
          ...source,
          id: uid(),
          points: source.points.map(([x, y]) => [x + 0.02, y + 0.02] as [number, number]),
        };
        break;
      default:
        copy = { ...source, id: uid(), x: source.x + 0.02, y: source.y + 0.02 };
        break;
    }
    const nextList = [...list, copy];
    setPageAnnotations(nextList, { commit: true });
    setSelectedAnnId(copy.id);
  };

  const deleteSelectedAnnotation = () => {
    if (!selectedAnnId || !editingPageId) return;
    const list = annotations[editingPageId] ?? [];
    setPageAnnotations(list.filter((item) => item.id !== selectedAnnId), { commit: true });
    setSelectedAnnId(null);
  };

  const selectTool = (next: EditorTool) => {
    setTool(next);
    setSelectedAnnId(null);
    if (next === "highlight") {
      setStyle((current) => ({ ...current, color: "#FFE066", strokeWidth: 16, opacity: 0.4 }));
    } else if (next === "pen") {
      setStyle((current) => ({ ...current, color: "#1F2937", strokeWidth: 2, opacity: 1 }));
    } else if (next === "text") {
      setStyle((current) => ({ ...current, color: "#1F2937", opacity: 1 }));
    }
    if (next === "image") {
      imageInputRef.current?.click();
      setTool("select");
    }
    if (next === "signature") {
      setSignatureOpen(true);
      setTool("select");
    }
  };

  const insertImageAnnotation = async (dataUrl: string) => {
    if (!editingPage || !editingPageId) return;
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Could not read the image"));
        element.src = dataUrl;
      });
      const aspect = image.naturalHeight / Math.max(1, image.naturalWidth);
      let w = 0.35;
      let h = aspect * w * (editingPage.widthPt / editingPage.heightPt);
      if (h > 0.7) {
        h = 0.7;
        w = h / aspect / (editingPage.widthPt / editingPage.heightPt);
      }
      const annotation: Annotation = {
        id: uid(),
        pageId: editingPage.id,
        type: "image",
        color: "#000000",
        opacity: 1,
        x: Math.max(0, (1 - w) / 2),
        y: Math.max(0, (1 - h) / 2),
        w,
        h,
        dataUrl,
        rot: pageRotation(editingPage),
      };
      const list = annotations[editingPageId] ?? [];
      setPageAnnotations([...list, annotation], { commit: true });
      setSelectedAnnId(annotation.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not place that image");
    }
  };

  // ---------------------------------------------------------------- export
  const exportName = `${baseName(firstDocName())}-edited.pdf`;

  const buildResult = async () =>
    buildEditorPdf({
      pages,
      annotations,
      docs,
      options: {
        filename: exportName,
        watermark: watermark.text.trim() ? watermark : null,
      },
    });

  const onExport = async () => {
    setBusy("export");
    try {
      const result = await buildResult();
      downloadBytes(result.bytes, result.name, result.mime);
      toast.success(`Exported ${pages.length} ${pages.length === 1 ? "page" : "pages"} → ${result.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export the PDF");
    } finally {
      setBusy(null);
    }
  };

  const onSaveToFiles = async () => {
    setBusy("save");
    try {
      const result = await buildResult();
      await getStorage().files.put({
        id: uid(12),
        kind: "pdf",
        name: result.name,
        mime: result.mime,
        size: result.bytes.length,
        bytes: result.bytes,
        createdAt: Date.now(),
        source: "pdf-editor",
      });
      toast.success(`Saved ${result.name} to Files`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save to Files");
    } finally {
      setBusy(null);
    }
  };

  // ------------------------------------------------------------- selection
  const onThumbSelect = (pageId: string, event: { shift: boolean; meta: boolean }) => {
    const index = pages.findIndex((page) => page.id === pageId);
    if (event.shift && anchorRef.current) {
      const anchorIndex = pages.findIndex((page) => page.id === anchorRef.current);
      if (anchorIndex !== -1) {
        const [start, end] = anchorIndex <= index ? [anchorIndex, index] : [index, anchorIndex];
        setSelected(new Set(pages.slice(start, end + 1).map((page) => page.id)));
        return;
      }
    }
    if (event.meta) {
      const next = new Set(selected);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      setSelected(next);
      anchorRef.current = pageId;
      return;
    }
    setSelected(new Set([pageId]));
    anchorRef.current = pageId;
  };

  const docList = useMemo(() => Object.values(docs), [docs]);
  const annotationTotal = useMemo(
    () => Object.values(annotations).reduce((sum, list) => sum + list.length, 0),
    [annotations]
  );

  const canExtract =
    selected.size > 0 &&
    pages.some((page) => selected.has(page.id) && page.docId !== null);

  const enterAnnotate = (pageId: string) => {
    setSelectedAnnId(null);
    setEditingPageId(pageId);
    setMode("annotate");
  };

  const undoable = history.past.length > 0;
  const redoable = history.future.length > 0;

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      {/* header */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
        <Link
          href="/tools"
          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          title="Back to tools"
        >
          <ChevronLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight">PDF Editor</h1>
          <p className="hidden text-[10px] leading-3 text-muted-foreground sm:block">
            Rearrange, mark up and export — files never leave your device
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            disabled={busy !== null}
            onClick={() => replaceInputRef.current?.click()}
            title="Start over with a new file"
          >
            <FolderOpen className="size-4" />
            <span className="hidden sm:inline">New file</span>
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={undo} disabled={!undoable} aria-label="Undo" title="Undo (⌘Z)">
            <Undo2 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={redo} disabled={!redoable} aria-label="Redo" title="Redo (⇧⌘Z)">
            <Redo2 className="size-4" />
          </Button>
          {mode === "annotate" ? (
            <div className="mr-1 flex items-center rounded-md bg-muted px-1">
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))} aria-label="Zoom out" title="Zoom out">
                <ZoomOut className="size-4" />
              </Button>
              <span className="min-w-10 text-center font-mono text-[10px] text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} aria-label="Zoom in" title="Zoom in">
                <ZoomIn className="size-4" />
              </Button>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            disabled={!pages.length || busy !== null}
            onClick={onSaveToFiles}
            title="Save the edited PDF to your Files"
          >
            {busy === "save" ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            <span className="hidden sm:inline">Save to Files</span>
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!pages.length || busy !== null}
            onClick={onExport}
          >
            {busy === "export" ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Export
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* left rail (annotate mode) */}
        {mode === "annotate" ? (
          <nav className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-border py-3" aria-label="Annotation tools">
            {TOOLS.map((def) => (
              <button
                key={def.id}
                type="button"
                title={`${def.label}${def.key ? ` (${def.key.toUpperCase()})` : ""}`}
                aria-pressed={tool === def.id}
                onClick={() => selectTool(def.id)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-md transition-colors",
                  tool === def.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <def.icon className="size-4" />
              </button>
            ))}
          </nav>
        ) : null}

        {/* main view */}
        {pages.length === 0 ? (
          <EmptyDrop onFiles={addFiles} onPick={() => filesInputRef.current?.click()} />
        ) : mode === "organize" ? (
          <OrganizeView
            pages={pages}
            docs={docs}
            annotations={annotations}
            selected={selected}
            onSelect={onThumbSelect}
            onReorder={(next) => withPages(next)}
            onDropFiles={addFiles}
            onAnnotate={enterAnnotate}
          />
        ) : editingPage ? (
          <AnnotateView
            page={editingPage}
            doc={editingDoc}
            annotations={pageAnnotations}
            tool={tool}
            style={style}
            selectedId={selectedAnnId}
            onSelect={setSelectedAnnId}
            onGestureStart={checkpoint}
            onChange={setPageAnnotations}
            onDone={() => setMode("organize")}
            pageIndex={editingIndex}
            pageCount={pages.length}
            onPrev={() => {
              if (editingIndex > 0) {
                setSelectedAnnId(null);
                setEditingPageId(pages[editingIndex - 1].id);
              }
            }}
            onNext={() => {
              if (editingIndex < pages.length - 1) {
                setSelectedAnnId(null);
                setEditingPageId(pages[editingIndex + 1].id);
              }
            }}
            zoom={zoom}
          />
        ) : null}

        {/* right panel */}
        {pages.length > 0 ? (
          <aside className="flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-border">
            {mode === "organize" ? (
              <OrganizePanel
                pages={pages}
                selectedCount={selected.size}
                hasSelection={selected.size > 0}
                canExtract={canExtract}
                docs={docList}
                onRotate={organizeRotate}
                onDuplicate={organizeDuplicate}
                onDelete={organizeDelete}
                onMoveToStart={organizeMoveToStart}
                onMoveToEnd={organizeMoveToEnd}
                onReverse={organizeReverse}
                onBlank={organizeBlank}
                onExtract={organizeExtract}
                onAddFiles={addFiles}
                onSelectAll={() => setSelected(new Set(pages.map((page) => page.id)))}
                onSelectNone={() => setSelected(new Set())}
                watermark={watermark}
                onWatermarkChange={(update) => setWatermark((current) => ({ ...current, ...update }))}
              />
            ) : (
              <AnnotatePanel
                tool={tool}
                onToolChange={selectTool}
                style={style}
                onStyleChange={updateSelectedStyle}
                annotations={pageAnnotations}
                selected={pageAnnotations.find((item) => item.id === selectedAnnId) ?? null}
                onSelect={setSelectedAnnId}
                onDeleteSelected={deleteSelectedAnnotation}
                onDuplicateSelected={duplicateSelectedAnnotation}
              />
            )}
          </aside>
        ) : null}
      </div>

      {/* status bar */}
      <footer className="flex h-8 shrink-0 items-center gap-3 border-t border-border px-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-[#3BB273]" />
          {pages.length
            ? `${pages.length} ${pages.length === 1 ? "page" : "pages"}${
                annotationTotal ? ` · ${annotationTotal} marked` : ""
              }`
            : "Drop a file to begin"}
        </span>
        <span className="ml-auto font-mono text-[10px]">
          100% local · nothing leaves your device
        </span>
      </footer>

      {/* hidden inputs */}
      <input
        ref={replaceInputRef}
        type="file"
        multiple
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(event) => {
          replaceWithFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(event) => {
          addFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void fileToDataUrl(file).then(insertImageAnnotation);
          event.target.value = "";
        }}
      />
      <SignaturePad
        open={signatureOpen}
        onOpenChange={setSignatureOpen}
        onInsert={(dataUrl) => void insertImageAnnotation(dataUrl)}
      />
    </div>
  );
}

/** Apply a style change to one annotation, respecting what each type uses. */
function applyStyle(ann: Annotation, update: Partial<EditorStyle>): Annotation {
  switch (ann.type) {
    case "text":
      return {
        ...ann,
        color: update.color ?? ann.color,
        opacity: update.opacity ?? ann.opacity,
        fontSize: update.fontSize ?? ann.fontSize,
      };
    case "image":
      return { ...ann, opacity: update.opacity ?? ann.opacity };
    default:
      return {
        ...ann,
        color: update.color ?? ann.color,
        opacity: update.opacity ?? ann.opacity,
        width: update.strokeWidth ?? ann.width,
      };
  }
}

async function fileToDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the image"));
    reader.readAsDataURL(file);
  });
  // Downscale huge images so export stays reasonable.
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not decode the image"));
      element.src = dataUrl;
    });
    const max = 1600;
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    if (longest <= max) return dataUrl;
    const ratio = max / longest;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const context = canvas.getContext("2d");
    if (!context) return dataUrl;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return dataUrl;
  }
}

function EmptyDrop({
  onFiles,
  onPick,
}: {
  onFiles: (files: File[]) => void;
  onPick: () => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  return (
    <div
      className="flex flex-1 items-center justify-center p-6"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          setDragOver(false);
          onFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <div
        className={cn(
          "flex w-full max-w-md flex-col items-start gap-4 rounded-2xl px-8 py-10 text-left transition-colors",
          dragOver ? "bg-primary/10" : "bg-card"
        )}
      >
        <h2 className="text-xl font-semibold tracking-tight">Start with a file</h2>
        <p className="max-w-sm text-sm leading-5 text-muted-foreground">
          Drop a PDF or images anywhere on this page. Everything is processed in your
          browser — nothing is uploaded, ever.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPick}
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-1.5")}
          >
            Browse files
          </button>
          <span className="text-xs text-muted-foreground">or paste from the clipboard</span>
        </div>
      </div>
    </div>
  );
}
