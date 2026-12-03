import {
  degrees,
  StandardFonts,
  type PDFFont,
  type PDFPage,
  type PDFDocument,
} from "pdf-lib";
import type { Value } from "@/lib/types";
import { parseRanges } from "@/lib/utils/ranges";
import { baseName } from "@/lib/utils/text";
import { renderTemplate } from "@/lib/utils/template";
import { hexToRgb, loadPdf, needPdf, savePdf } from "./document";

export type OverlayPosition =
  | "diagonal-center"
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface OverlayOptions {
  text: string;
  size?: number;
  color?: string;
  opacity?: number;
  angle?: number;
  position?: OverlayPosition;
  margin?: number;
  pages?: string;
  start?: number;
  skipFirst?: boolean;
}

/** Standard-font sanitizer (WinAnsi cannot encode every Unicode character). */
export function makeSanitizer(font: PDFFont) {
  const cache = new Map<string, string>();
  return (value: string): string =>
    Array.from(String(value).replace(/\t/g, "    "))
      .map((char) => {
        if (!cache.has(char)) {
          try {
            font.encodeText(char);
            cache.set(char, char);
          } catch {
            cache.set(char, "?");
          }
        }
        return cache.get(char)!;
      })
      .join("");
}

export function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    while (
      font.widthOfTextAtSize(current, size) > maxWidth &&
      current.length > 1
    ) {
      let index = current.length - 1;
      while (
        index > 1 &&
        font.widthOfTextAtSize(current.slice(0, index), size) > maxWidth
      ) {
        index--;
      }
      lines.push(current.slice(0, index));
      current = current.slice(index);
    }
  }
  lines.push(current);
  return lines;
}

function positionOnPage(
  page: PDFPage,
  text: string,
  font: PDFFont,
  size: number,
  position: OverlayPosition,
  margin: number
): { x: number; y: number } {
  const { width, height } = page.getSize();
  if (position === "diagonal-center") {
    return { x: width / 2, y: height / 2 };
  }
  const [vertical, horizontal] = position.split("-") as [
    "top" | "bottom",
    "left" | "center" | "right",
  ];
  const textWidth = font.widthOfTextAtSize(text, size);
  const x =
    horizontal === "left"
      ? margin
      : horizontal === "right"
        ? width - textWidth - margin
        : (width - textWidth) / 2;
  const y = vertical === "top" ? height - margin - size : margin;
  return { x, y };
}

/**
 * Generic text overlay primitive. Everything watermark- and page-number-like
 * is a preset over this function.
 */
export async function drawTextOverlay(
  value: Value,
  options: OverlayOptions
): Promise<Value> {
  const file = needPdf(value);
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold =
    options.position === "diagonal-center"
      ? await doc.embedFont(StandardFonts.HelveticaBold)
      : font;
  const sanitize = makeSanitizer(bold);
  const pages = doc.getPages();
  let indexes = parseRanges(options.pages, pages.length);
  if (options.skipFirst) indexes = indexes.filter((index) => index !== 0);

  const size = Math.max(1, Number(options.size) || 12);
  const angle = Number(options.angle) || 0;
  const opacity = Math.max(0, Math.min(1, Number(options.opacity ?? 1)));
  const start = Number(options.start) || 1;
  const numberOffset = options.skipFirst ? 1 : 0;
  const total = pages.length - numberOffset;

  for (const index of indexes) {
    const page = pages[index];
    const text = sanitize(
      renderTemplate(options.text, {
        n: start + index - numberOffset,
        total,
        name: baseName(file.name),
        page: index + 1,
      })
    );
    const anchor = positionOnPage(
      page,
      text,
      bold,
      size,
      options.position ?? "diagonal-center",
      Number(options.margin) || 28
    );
    if ((options.position ?? "diagonal-center") === "diagonal-center") {
      const radians = (angle * Math.PI) / 180;
      const textWidth = bold.widthOfTextAtSize(text, size);
      page.drawText(text, {
        x:
          anchor.x -
          (textWidth / 2) * Math.cos(radians) +
          (size / 3) * Math.sin(radians),
        y:
          anchor.y -
          (textWidth / 2) * Math.sin(radians) -
          (size / 3) * Math.cos(radians),
        size,
        font: bold,
        color: hexToRgb(options.color),
        opacity,
        rotate: degrees(angle),
      });
    } else {
      page.drawText(text, {
        x: anchor.x,
        y: anchor.y,
        size,
        font: bold,
        color: hexToRgb(options.color),
        opacity,
      });
    }
  }

  return savePdf(doc, `${baseName(file.name)}-stamped.pdf`);
}

export type { PDFDocument };
