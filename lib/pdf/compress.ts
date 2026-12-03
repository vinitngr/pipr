import type { BinaryValue } from "@/lib/types";
import { mkPdf } from "./document";

export interface CompressOptions {
  /** JPEG quality for the re-rendered pages (0.1–1). */
  quality: number;
  /** Render resolution in DPI (lower = smaller file). */
  dpi: number;
  /** Drop color to grayscale (often saves another chunk). */
  grayscale: boolean;
  filename: string;
}

/**
 * Rebuild a PDF by re-rendering every page as a JPEG at the chosen quality.
 * This genuinely shrinks scanned or image-heavy PDFs. Honest trade-off:
 * vector text becomes an image — it still looks right at reading zoom but is
 * no longer selectable, and the tool says so.
 */
export async function compressPdf(
  bytes: Uint8Array,
  options: CompressOptions
): Promise<{ pdf: BinaryValue; originalSize: number; newSize: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const doc = await task.promise;

  const { jsPDF } = await import("jspdf");
  const quality = Math.min(1, Math.max(0.1, options.quality || 0.6));
  const scale = (options.dpi || 110) / 72;
  let pdf: import("jspdf").jsPDF | null = null;

  try {
    for (let index = 1; index <= doc.numPages; index++) {
      const page = await doc.getPage(index);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not available in this browser");
      if (options.grayscale) ctx.filter = "grayscale(1)";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/jpeg", quality);

      // Keep the original page size in points.
      const points = page.getViewport({ scale: 1 });
      const width = points.width;
      const height = points.height;
      if (!pdf) {
        pdf = new jsPDF({ unit: "pt", format: [width, height] });
      } else {
        pdf.addPage([width, height]);
      }
      pdf.addImage(dataUrl, "JPEG", 0, 0, width, height);
    }
  } finally {
    const destroyable = doc as { destroy?: () => unknown };
    if (typeof destroyable.destroy === "function") await destroyable.destroy();
  }

  if (!pdf) throw new Error("The PDF has no pages to compress");
  const out = new Uint8Array(pdf.output("arraybuffer") as ArrayBuffer);
  return {
    pdf: mkPdf(options.filename || "compressed.pdf", out),
    originalSize: bytes.length,
    newSize: out.length,
  };
}

/** "1.4 MB → 320 KB (−77%)" — honest savings line for the output panel. */
export function formatSavings(original: number, next: number): string {
  const units = ["B", "KB", "MB", "GB"];
  const fmt = (value: number): string => {
    let size = value;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
      size /= 1024;
      unit++;
    }
    return `${size >= 100 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
  };
  const percent = original > 0 ? Math.round((1 - next / original) * 100) : 0;
  return `${fmt(original)} → ${fmt(next)} (${percent >= 0 ? "−" : "+"}${Math.abs(percent)}%)`;
}
