"use client";

import type { BinaryValue } from "@/lib/types";

type Destroyable = { destroy?: () => void | Promise<void> };

async function cleanupPdf(doc: unknown, task: unknown) {
  const docTarget = doc as Destroyable;
  const taskTarget = task as Destroyable;
  if (typeof docTarget?.destroy === "function") {
    await docTarget.destroy();
  } else {
    await taskTarget?.destroy?.();
  }
}

async function loadDocument(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs.getDocument({ data: bytes.slice() });
}

/** Render a small thumbnail for a PDF page using pdfjs-dist. */
export async function renderPdfThumbnail(
  bytes: Uint8Array,
  pageIndex: number,
  scale = 0.4
): Promise<string> {
  const task = await loadDocument(bytes);
  const doc = await task.promise;
  try {
    const page = await doc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/png");
  } finally {
    await cleanupPdf(doc, task);
  }
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const task = await loadDocument(bytes);
  const doc = await task.promise;
  try {
    return doc.numPages;
  } finally {
    await cleanupPdf(doc, task);
  }
}

export type { BinaryValue };
