import { PDFDocument, rgb } from "pdf-lib";
import type { ParamValue } from "@/lib/types";

/**
 * PDF redaction: find sensitive pieces (emails, phone numbers, cards, custom
 * words) on each page and paint opaque boxes over them.
 *
 * Honest by design: this paints over the text visually. The characters under
 * the box are still in the file — for legal-grade redaction, print or flatten
 * afterwards. The tool description says so too.
 */

export interface TextItemBox {
  text: string;
  /** Left edge in PDF points (unrotated space, origin bottom-left). */
  x: number;
  /** Baseline of the text in PDF points (y up). */
  baselineY: number;
  /** Width of the whole item string in points. */
  width: number;
  /** Font height in points. */
  height: number;
  /**
   * Optional glyph measurer (browser). Char-count math misplaces boxes on
   * proportional fonts — measuring the actual prefix puts the box on the
   * matched text instead of a "random area" nearby.
   */
  measure?: (text: string) => number;
}

export interface RedactBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RedactOptions {
  email: boolean;
  phone: boolean;
  card: boolean;
  numbers: boolean;
  urls: boolean;
  words: string[];
  regex: string;
  wholeLine: boolean;
}

export const EMAIL_PATTERN = /[\w.+-]+@[\w-]+\.[\w.-]{2,}/g;
/** Sequences of ≥7 digits that may contain spaces, dots, dashes, parens. */
export const PHONE_PATTERN = /(?:\+?\d[\d\s().-]{6,14}\d)/g;
/** 13–16 digits, optionally grouped by spaces or dashes. */
export const CARD_PATTERN = /(?:\d[ -]?){12,15}\d/g;
/** Standalone ID-like numbers: runs of 4+ digits (invoices, IDs, years). */
export const NUMBERS_PATTERN = /\b\d{4,}\b/g;
/** http(s) links. */
export const URLS_PATTERN = /https?:\/\/[^\s<>")\]]+/gi;

/** Order matters: most specific first, so card numbers beat phone numbers. */
const PATTERNS: Array<keyof RedactOptions> = ["email", "card", "phone", "numbers", "urls"];

const REGEX_BY_KEY: Record<string, RegExp> = {
  email: EMAIL_PATTERN,
  phone: PHONE_PATTERN,
  card: CARD_PATTERN,
  numbers: NUMBERS_PATTERN,
  urls: URLS_PATTERN,
};

function boxesForItem(
  item: TextItemBox,
  matches: Array<{ index: number; length: number }>,
  wholeLine: boolean
): RedactBox[] {
  const out: RedactBox[] = [];
  const top = item.baselineY - item.height * 0.88;
  const bottom = item.baselineY + item.height * 0.28;
  if (wholeLine) {
    // Deterministic escape hatch: cover the whole run of text that contains
    // a match — no proportional-font math can place this wrong.
    if (matches.length) {
      out.push({
        page: 0,
        x: Math.max(0, item.x - 1),
        y: top,
        width: item.width + 2,
        height: bottom - top,
      });
    }
    return out;
  }
  // Points per measured unit — glyph-exact when `measure` exists, otherwise
  // a plain char-count estimate (which is where boxes used to drift).
  const fullUnits = item.measure
    ? item.measure(item.text)
    : Math.max(1, item.text.length);
  const unit = item.width / Math.max(1e-6, fullUnits);
  for (const match of matches) {
    const startUnits = item.measure
      ? item.measure(item.text.slice(0, match.index))
      : match.index;
    const matchUnits = item.measure
      ? item.measure(item.text.substr(match.index, match.length))
      : match.length;
    const width = matchUnits * unit + 2;
    if (width <= 2.5) continue;
    out.push({
      page: 0,
      x: Math.max(0, item.x + startUnits * unit - 1),
      y: top,
      width,
      height: bottom - top,
    });
  }
  return out;
}

function collectMatches(text: string, source: string): Array<{ index: number; length: number }> {
  const pattern = new RegExp(source, "g");
  const out: Array<{ index: number; length: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    out.push({ index: match.index, length: match[0].length });
    if (match[0].length === 0) pattern.lastIndex++;
  }
  return out;
}

/** All matches inside one item's text, as character offsets. */
export function matchesInText(text: string, options: RedactOptions): Array<{ index: number; length: number }> {
  const matches: Array<{ index: number; length: number }> = [];
  const push = (index: number, length: number) => {
    if (length <= 0) return;
    const overlaps = matches.some(
      (existing) => index < existing.index + existing.length && existing.index < index + length
    );
    if (!overlaps) matches.push({ index, length });
  };
  for (const key of PATTERNS) {
    if (!options[key]) continue;
    for (const match of collectMatches(text, REGEX_BY_KEY[key].source)) {
      push(match.index, match.length);
    }
  }
  for (const word of options.words) {
    if (!word) continue;
    const haystack = text.toLowerCase();
    const needle = word.toLowerCase();
    let index = haystack.indexOf(needle);
    while (index !== -1) {
      push(index, needle.length);
      index = haystack.indexOf(needle, index + needle.length);
    }
  }
  if (options.regex) {
    let pattern: RegExp;
    try {
      pattern = new RegExp(options.regex, "gi");
    } catch (error) {
      throw new Error(
        `Invalid redaction regex: ${error instanceof Error ? error.message : String(error)}`
      );
    }
    for (const match of collectMatches(text, pattern.source)) {
      push(match.index, match.length);
    }
  }
  return matches.sort((a, b) => a.index - b.index);
}

/** Which redactions would match, per page — used by both the tool and tests. */
export function matchBoxes(
  pages: TextItemBox[][],
  options: RedactOptions
): RedactBox[] {
  const boxes: RedactBox[] = [];
  pages.forEach((items, pageIndex) => {
    for (const item of items) {
      for (const box of boxesForItem(item, matchesInText(item.text, options), options.wholeLine)) {
        boxes.push({ ...box, page: pageIndex });
      }
    }
  });
  return boxes;
}

export function countMatches(pages: TextItemBox[][], options: RedactOptions): number {
  let total = 0;
  for (const pageItems of pages) {
    for (const item of pageItems) {
      total += matchesInText(item.text, options).length;
    }
  }
  return total;
}

/**
 * Browser-side extraction: pdf.js text items carry their transform in
 * unrotated PDF user space (y up) — exactly the space pdf-lib draws in.
 * No viewport math needed.
 */
export async function extractTextItems(
  pdfjs: typeof import("pdfjs-dist"),
  bytes: Uint8Array
): Promise<TextItemBox[][]> {
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  // One offscreen canvas measures glyph runs so redaction boxes land on the
  // actual text instead of a proportional-font guess.
  let ctx: CanvasRenderingContext2D | null = null;
  const measurer =
    (fontSize: number) =>
    (text: string): number => {
      if (typeof document === "undefined") return text.length * fontSize * 0.5;
      if (!ctx) {
        ctx = document.createElement("canvas").getContext("2d");
        if (!ctx) return text.length * fontSize * 0.5;
      }
      ctx.font = `${fontSize}px system-ui, sans-serif`;
      return ctx.measureText(text).width;
    };
  const pages: TextItemBox[][] = [];
  try {
    for (let index = 1; index <= doc.numPages; index++) {
      const page = await doc.getPage(index);
      const content = await page.getTextContent();
      const items: TextItemBox[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str?.trim()) continue;
        const transform = item.transform as number[];
        const fontHeight = Math.hypot(transform[2], transform[3]) || item.height || 10;
        items.push({
          text: item.str,
          x: transform[4],
          baselineY: transform[5],
          width: item.width,
          height: fontHeight,
          measure: measurer(fontHeight),
        });
      }
      pages.push(items);
    }
  } finally {
    const destroyable = doc as { destroy?: () => unknown };
    if (typeof destroyable.destroy === "function") await destroyable.destroy();
  }
  return pages;
}

/** Paint the boxes onto the PDF. Pages are matched by index. */
export async function stampRedactions(
  bytes: Uint8Array,
  boxes: RedactBox[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes.slice());
  const pages = doc.getPages();
  for (const box of boxes) {
    const page = pages[box.page];
    if (!page) continue;
    // pdf.js user space starts at the crop box — honor its origin so boxes
    // do not drift on PDFs whose media/crop box is not at (0, 0).
    const frame =
      typeof page.getCropBox === "function" ? page.getCropBox() : page.getMediaBox();
    page.drawRectangle({
      x: frame.x + box.x,
      y: frame.y + (frame.height - box.y - box.height),
      width: box.width,
      height: box.height,
      color: rgb(0.05, 0.05, 0.07),
    });
  }
  return doc.save();
}

export function redactParams(params: Record<string, ParamValue>): RedactOptions {
  return {
    email: params.email === true,
    phone: params.phone === true,
    card: params.card === true,
    numbers: params.numbers === true,
    urls: params.urls === true,
    words: String(params.words ?? "")
      .split("\n")
      .map((word) => word.trim())
      .filter(Boolean),
    regex: String(params.regex ?? "").trim(),
    wholeLine: String(params.coverage ?? "").includes("Whole"),
  };
}
