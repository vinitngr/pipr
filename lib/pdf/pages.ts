import { degrees, PDFDocument } from "pdf-lib";
import type { BinaryValue, Value } from "@/lib/types";
import { parseRanges } from "@/lib/utils/ranges";
import { baseName } from "@/lib/utils/text";
import { loadPdf, mkPdf, needPdf, savePdf } from "./document";

async function copyInto(
  source: PDFDocument,
  indexes: number[]
): Promise<PDFDocument> {
  const out = await PDFDocument.create();
  const copied = await out.copyPages(source, indexes);
  copied.forEach((page) => out.addPage(page));
  return out;
}

export async function mergePdfs(
  values: Value,
  filename = "merged.pdf"
): Promise<BinaryValue> {
  const list: Value[] = Array.isArray(values) ? (values as Value[]) : [];
  if (!list.length) {
    throw new Error("No PDFs to merge");
  }
  const out = await PDFDocument.create();
  for (const value of list) {
    const source = await loadPdf(value);
    const pages = await out.copyPages(source, source.getPageIndices());
    pages.forEach((page) => out.addPage(page));
  }
  return savePdf(out, filename || "merged.pdf");
}

export async function splitPdf(
  value: Value,
  options: {
    mode: "every" | "n" | "ranges";
    n?: number;
    ranges?: string;
    name?: string;
  }
): Promise<BinaryValue[]> {
  const source = await loadPdf(value);
  const total = source.getPageCount();
  const groups: number[][] = [];

  if (options.mode === "n") {
    const size = Math.max(1, Number(options.n) || 1);
    for (let start = 0; start < total; start += size) {
      groups.push(
        Array.from({ length: Math.min(size, total - start) }, (_, i) => start + i)
      );
    }
  } else if (options.mode === "ranges") {
    String(options.ranges ?? "")
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((range) => groups.push(parseRanges(range, total)));
    if (!groups.length) throw new Error("Enter at least one page range");
  } else {
    for (let i = 0; i < total; i++) groups.push([i]);
  }

  const stem = baseName(needPdf(value).name);
  const results: BinaryValue[] = [];
  for (let i = 0; i < groups.length; i++) {
    const doc = await copyInto(source, groups[i]);
    results.push(
      await savePdf(doc, `${stem}-part${String(i + 1).padStart(2, "0")}.pdf`)
    );
  }
  return results;
}

export async function extractPages(
  value: Value,
  pages: string
): Promise<BinaryValue> {
  const source = await loadPdf(value);
  const indexes = parseRanges(pages, source.getPageCount(), {
    allowEmptyAll: false,
  });
  if (!indexes.length) throw new Error("No pages selected");
  const doc = await copyInto(source, indexes);
  return savePdf(doc, `${baseName(needPdf(value).name)}-extract.pdf`);
}

export async function removePages(
  value: Value,
  pages: string
): Promise<BinaryValue> {
  // Blank = remove nothing (matches the page picker's exclude semantics).
  if (!String(pages ?? "").trim()) {
    const file = needPdf(value);
    return mkPdf(`${baseName(file.name)}-trimmed.pdf`, file.bytes);
  }
  const doc = await loadPdf(value);
  const indexes = [
    ...new Set(
      parseRanges(pages, doc.getPageCount(), { allowEmptyAll: false })
    ),
  ].sort((a, b) => b - a);
  if (indexes.length >= doc.getPageCount()) {
    throw new Error("Cannot remove every page");
  }
  indexes.forEach((index) => doc.removePage(index));
  return savePdf(doc, `${baseName(needPdf(value).name)}-trimmed.pdf`);
}

export async function rotatePages(
  value: Value,
  angle: number,
  pages = ""
): Promise<BinaryValue> {
  const doc = await loadPdf(value);
  const all = doc.getPages();
  for (const index of parseRanges(pages, all.length)) {
    all[index].setRotation(
      degrees((all[index].getRotation().angle + angle) % 360)
    );
  }
  return savePdf(doc, `${baseName(needPdf(value).name)}-rotated.pdf`);
}

export async function reorderPages(
  value: Value,
  order = "",
  reverse = false
): Promise<BinaryValue> {
  const source = await loadPdf(value);
  const total = source.getPageCount();
  let indexes = parseRanges(order, total);
  if (reverse) indexes = indexes.reverse();
  const doc = await copyInto(source, indexes);
  return savePdf(doc, `${baseName(needPdf(value).name)}-reordered.pdf`);
}

export async function insertBlankPages(
  value: Value,
  after: string | number,
  count: number
): Promise<BinaryValue> {
  const doc = await loadPdf(value);
  const total = doc.getPageCount();
  const raw = String(after ?? "").trim().toLowerCase();
  const position =
    raw === "last" || raw === "end"
      ? total
      : Math.max(0, Math.min(total, Number.parseInt(raw, 10) || 0));
  const reference = doc.getPage(
    Math.max(0, Math.min(total - 1, position - 1))
  ).getSize();
  for (let i = 0; i < Math.max(1, Number(count) || 1); i++) {
    doc.insertPage(position, [reference.width, reference.height]);
  }
  return savePdf(doc, `${baseName(needPdf(value).name)}-blank.pdf`);
}

export async function flattenForm(value: Value): Promise<BinaryValue> {
  const doc = await loadPdf(value);
  try {
    doc.getForm().flatten();
  } catch (error) {
    console.warn("Could not flatten form", error);
  }
  return savePdf(doc, `${baseName(needPdf(value).name)}-flat.pdf`);
}

export async function optimizePdf(value: Value): Promise<{
  pdf: BinaryValue;
  saved: string;
}> {
  const file = needPdf(value);
  const doc = await loadPdf(file);
  const out = await doc.save({ useObjectStreams: true });
  const best = out.length < file.bytes.length ? out : file.bytes;
  const pct = ((1 - best.length / file.bytes.length) * 100).toFixed(1);
  return {
    pdf: mkPdf(`${baseName(file.name)}-opt.pdf`, best),
    saved: `${(file.bytes.length / 1024).toFixed(1)} KB → ${(
      best.length / 1024
    ).toFixed(1)} KB (${pct}% smaller)`,
  };
}
