"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";

type Destroyable = { destroy?: () => void | Promise<void> };

const docCache = new Map<string, Promise<PDFDocumentProxy>>();
const thumbCache = new Map<string, string>();
const MAX_THUMBS = 600;

let active: Array<Promise<unknown>> = [];
const waiting: Array<() => void> = [];
const MAX_CONCURRENT = 3;

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  while (active.length >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  const promise = task();
  active.push(promise as Promise<unknown>);
  try {
    return await promise;
  } finally {
    active = active.filter((entry) => entry !== promise);
    waiting.shift()?.();
  }
}

async function loadDocument(docId: string, bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const existing = docCache.get(docId);
  if (existing) return existing;
  const created = (async () => {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdfjs.getDocument({ data: bytes.slice() });
    const doc = await task.promise;
    return doc;
  })();
  docCache.set(docId, created);
  return created;
}

export interface RenderOptions {
  /** Additional rotation on top of the page's own rotation. */
  rotation?: number;
}

async function renderToCanvas(
  doc: PDFDocumentProxy,
  index: number,
  canvas: HTMLCanvasElement,
  scale: number,
  rotation: number
): Promise<void> {
  const page = await doc.getPage(index + 1);
  const viewport = page.getViewport({ scale, rotation });
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context unavailable");
  await page.render({ canvas, canvasContext: context, viewport }).promise;
}

/**
 * Render a page thumbnail as a data URL. Results are cached per
 * doc/page/rotation and rendered through a small queue so large documents
 * don't flood the pdf.js worker.
 */
export async function renderPageThumbnail(
  docId: string,
  bytes: Uint8Array,
  index: number,
  rotation = 0
): Promise<string> {
  const key = `${docId}:${index}:${(((rotation % 360) + 360) % 360) / 90}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;
  const dataUrl = await withSlot(async () => {
    const doc = await loadDocument(docId, bytes);
    const page = await doc.getPage(index + 1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(180 / base.width, 240 / base.height) * 2;
    const canvas = document.createElement("canvas");
    await renderToCanvas(doc, index, canvas, scale, rotation);
    return canvas.toDataURL("image/png");
  });
  if (thumbCache.size >= MAX_THUMBS) {
    const oldest = thumbCache.keys().next().value;
    if (oldest !== undefined) thumbCache.delete(oldest);
  }
  thumbCache.set(key, dataUrl);
  return dataUrl;
}

export interface RenderHandle {
  cancelled: boolean;
  /** The in-flight pdf.js render task, so callers can cancel it. */
  task?: { cancel: () => void } | null;
}

/** Render a page at an arbitrary scale straight into a canvas element. */
export async function renderPageInto(
  docId: string,
  bytes: Uint8Array,
  index: number,
  canvas: HTMLCanvasElement,
  scale: number,
  rotation = 0,
  handle?: RenderHandle
): Promise<void> {
  await withSlot(() => {
    if (handle?.cancelled) return Promise.resolve();
    return (async () => {
      const doc = await loadDocument(docId, bytes);
      if (handle?.cancelled) return;
      const page = await doc.getPage(index + 1);
      if (handle?.cancelled) return;
      const viewport = page.getViewport({ scale, rotation });
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D context unavailable");
      const task = page.render({ canvas, canvasContext: context, viewport });
      if (handle) handle.task = task;
      try {
        await task.promise;
      } catch (error) {
        if (!handle?.cancelled) throw error;
      }
    })();
  });
}

export async function releaseEditorDocs(): Promise<void> {
  const entries = [...docCache.entries()];
  docCache.clear();
  thumbCache.clear();
  await Promise.allSettled(
    entries.map(async ([, promise]) => {
      try {
        const doc = await promise;
        const target = doc as unknown as Destroyable;
        if (typeof target?.destroy === "function") await target.destroy();
      } catch {
        // already torn down
      }
    })
  );
}
