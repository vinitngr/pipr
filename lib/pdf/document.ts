import { PDFDocument, rgb, type RGB } from "pdf-lib";
import type { BinaryValue, Value } from "@/lib/types";
import { isBinary, isPdfValue } from "@/lib/engine/values";

export const PAGE_SIZES: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  "A4 landscape": [841.89, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
};

export function mkPdf(name: string, bytes: Uint8Array): BinaryValue {
  return { kind: "pdf", name: ensurePdfName(name), mime: "application/pdf", bytes };
}

export function mkFile(
  name: string,
  mime: string,
  bytes: Uint8Array
): BinaryValue {
  const isPdf = mime === "application/pdf" || /\.pdf$/i.test(name);
  const isImage = mime.startsWith("image/");
  return {
    kind: isPdf ? "pdf" : isImage ? "image" : "file",
    name,
    mime: mime || (isPdf ? "application/pdf" : "application/octet-stream"),
    bytes,
  };
}

export function ensurePdfName(name: string): string {
  const fallback = name?.trim() || "document.pdf";
  return /\.pdf$/i.test(fallback) ? fallback : `${fallback}.pdf`;
}

export function needPdf(value: Value, label = "Input"): BinaryValue {
  if (!isBinary(value) || !isPdfValue(value)) {
    throw new Error(`${label} must be a PDF`);
  }
  return value;
}

export async function loadPdf(value: Value): Promise<PDFDocument> {
  const file = needPdf(value);
  try {
    return await PDFDocument.load(file.bytes, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/encrypt/i.test(message)) {
      throw new Error(
        `"${file.name}" is password protected. Add an "Unlock PDF" step first.`
      );
    }
    throw new Error(`Could not read "${file.name}": ${message}`);
  }
}

export async function savePdf(
  doc: PDFDocument,
  name: string,
  options?: Parameters<PDFDocument["save"]>[0]
): Promise<BinaryValue> {
  const bytes = await doc.save(options);
  return mkPdf(name, bytes);
}

export function hexToRgb(hex: string | undefined): RGB {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  const value = match ? parseInt(match[1], 16) : 0;
  return rgb(
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255
  );
}

export function mm(value: number): number {
  return value * 2.834645669;
}

export interface PdfInfo {
  name: string;
  bytes: number;
  size: string;
  pages: number;
  encrypted: boolean;
  title: string;
  author: string;
  subject: string;
  producer: string;
  firstPage: string;
}

export async function getPdfInfo(value: Value): Promise<PdfInfo> {
  const file = needPdf(value);
  const doc = await PDFDocument.load(file.bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const first = doc.getPageCount()
    ? doc.getPage(0).getSize()
    : { width: 0, height: 0 };
  const safe = (fn: () => string | undefined): string => {
    try {
      return fn() ?? "";
    } catch {
      return "";
    }
  };
  const encrypted = doc.isEncrypted;
  return {
    name: file.name,
    bytes: file.bytes.length,
    size: `${(file.bytes.length / 1024).toFixed(1)} KB`,
    pages: doc.getPageCount(),
    encrypted,
    title: encrypted ? "" : safe(() => doc.getTitle()),
    author: encrypted ? "" : safe(() => doc.getAuthor()),
    subject: encrypted ? "" : safe(() => doc.getSubject()),
    producer: encrypted ? "" : safe(() => doc.getProducer()),
    firstPage: `${Math.round(first.width)} x ${Math.round(first.height)} pt (${Math.round(
      (first.width / 72) * 25.4
    )} x ${Math.round((first.height / 72) * 25.4)} mm)`,
  };
}
