import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { BinaryValue, Value } from "@/lib/types";
import { mkPdf } from "@/lib/pdf/document";

/**
 * Build a tiny in-memory PDF where page i (1-based) has width 300 + i,
 * so tests can verify page order and count without text extraction.
 */
export async function makePdf(pages: number, label = "doc"): Promise<BinaryValue> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([300 + i, 200]);
    page.drawText(`${label} page ${i}`, {
      x: 16,
      y: 100,
      size: 14,
      font,
      color: rgb(0, 0, 0),
    });
  }
  const bytes = await doc.save();
  return mkPdf(`${label}.pdf`, bytes);
}

export async function pageCount(value: Value): Promise<number> {
  const doc = await PDFDocument.load((value as BinaryValue).bytes);
  return doc.getPageCount();
}

/** Widths of each page in order — encodes the original 1-based page number. */
export async function pageOrder(value: Value): Promise<number[]> {
  const doc = await PDFDocument.load((value as BinaryValue).bytes);
  return doc.getPages().map((page) => page.getWidth() - 300);
}
