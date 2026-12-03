import {
  degrees,
  LineCapStyle,
  PDFDocument,
  StandardFonts,
  type PDFFont,
  type PDFDocument as PdfLibDocument,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import type { BinaryValue, Value } from "@/lib/types";
import { hexToRgb, loadPdf, mkPdf } from "@/lib/pdf/document";
import { makeSanitizer } from "@/lib/pdf/annotate";
import type {
  AnnotationMap,
  EditorPage,
  ExportOptions,
  ImageAnnotation,
  LineAnnotation,
  PathAnnotation,
  ShapeAnnotation,
  TextAnnotation,
  WatermarkOptions,
} from "./types";

export interface BuildEditorPdfInput {
  pages: EditorPage[];
  annotations: AnnotationMap;
  /** docId → the source document to copy pages from. */
  docs: Record<string, { name: string; bytes: Uint8Array }>;
  options: ExportOptions;
}

const ASCENT_RATIO = 0.75;
const LINE_HEIGHT = 1.25;

type PageSize = Pick<EditorPage, "widthPt" | "heightPt">;

function clampOpacity(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function drawPath(
  page: PDFPage,
  annotation: PathAnnotation,
  source: PageSize
): void {
  const color = hexToRgb(annotation.color);
  const cap =
    annotation.type === "highlight" ? LineCapStyle.Butt : LineCapStyle.Round;  if (annotation.points.length === 1) {
    const [u, v] = annotation.points[0];
    const radius = annotation.width / 2;
    page.drawEllipse({
      x: u * source.widthPt,
      y: source.heightPt - v * source.heightPt,
      xScale: radius,
      yScale: radius,
      color,
      opacity: clampOpacity(annotation.opacity),
    });
    return;
  }
  // drawSvgPath uses y-down coordinates relative to the (x, y) anchor, which
  // matches the editor's top-left origin — deltas need no flipping.
  const [first] = annotation.points;
  const segments = annotation.points.map(
    ([u, v]) => `L ${u * source.widthPt},${v * source.heightPt}`
  );
  segments[0] = `M ${first[0] * source.widthPt},${first[1] * source.heightPt}`;
  page.drawSvgPath(segments.join(" "), {
    x: first[0] * source.widthPt,
    y: source.heightPt - first[1] * source.heightPt,
    borderColor: color,
    borderWidth: annotation.width,
    borderOpacity: clampOpacity(annotation.opacity),
    borderLineCap: cap,
  });
}

function drawShape(
  page: PDFPage,
  annotation: ShapeAnnotation,
  source: PageSize
): void {
  const color = hexToRgb(annotation.color);
  const x = annotation.x * source.widthPt;
  const y = source.heightPt - (annotation.y + annotation.h) * source.heightPt;
  const width = annotation.w * source.widthPt;
  const height = annotation.h * source.heightPt;
  const common = {
    color: annotation.fill ? color : undefined,
    opacity: annotation.fill ? clampOpacity(annotation.opacity) : undefined,
    borderColor: annotation.width > 0 ? color : undefined,
    borderWidth: annotation.width > 0 ? annotation.width : undefined,
    borderOpacity: annotation.width > 0 ? clampOpacity(annotation.opacity) : undefined,
  };
  if (annotation.type === "rect") {
    page.drawRectangle({ x, y, width, height, ...common });
  } else {
    page.drawEllipse({
      x: x + width / 2,
      y: y + height / 2,
      xScale: Math.max(0.1, width / 2),
      yScale: Math.max(0.1, height / 2),
      ...common,
    });
  }
}

function drawLineOrArrow(
  page: PDFPage,
  annotation: LineAnnotation,
  source: PageSize
): void {
  const color = hexToRgb(annotation.color);
  const start = {
    x: annotation.x1 * source.widthPt,
    y: source.heightPt - annotation.y1 * source.heightPt,
  };
  const end = {
    x: annotation.x2 * source.widthPt,
    y: source.heightPt - annotation.y2 * source.heightPt,
  };
  page.drawLine({
    start,
    end,
    thickness: annotation.width,
    color,
    opacity: clampOpacity(annotation.opacity),
  });
  if (annotation.type !== "arrow") return;

  // Arrow head: two short segments sweeping back from the tip.
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return;
  const headLength = Math.min(14, Math.max(6, annotation.width * 4));
  const angle = Math.atan2(dy, dx);
  const spread = Math.PI / 7;
  for (const offset of [angle + Math.PI - spread, angle + Math.PI + spread]) {
    page.drawLine({
      start: end,
      end: {
        x: end.x + headLength * Math.cos(offset),
        y: end.y + headLength * Math.sin(offset),
      },
      thickness: annotation.width,
      color,
      opacity: clampOpacity(annotation.opacity),
    });
  }
}

function drawTextAnnotation(
  page: PDFPage,
  annotation: TextAnnotation,
  source: PageSize,
  font: PDFFont,
  sanitize: (value: string) => string
): void {
  const color = hexToRgb(annotation.color);
  const x = annotation.x * source.widthPt;
  const topY = source.heightPt - annotation.y * source.heightPt;
  const lines = annotation.text.split("\n");
  lines.forEach((line, index) => {
    page.drawText(sanitize(line), {
      x,
      y: topY - annotation.fontSize * (ASCENT_RATIO + index * LINE_HEIGHT),
      size: annotation.fontSize,
      font,
      color,
      opacity: clampOpacity(annotation.opacity),
      // Captured rotation keeps typed text horizontal in the view it was
      // typed in; the viewer applies the page rotation on top.
      rotate: degrees(-annotation.rot),
    });
  });
}

/**
 * Anchor for a rotated image so the drawn bounding box equals the annotation
 * box. pdf-lib rotates images around the (x, y) anchor, so each capture
 * rotation needs its own corner:
 *   rot 0   → bottom-left      rot 180  → top-right
 *   rot 90  → top-left         rot 270  → bottom-right
 */
export function imageAnchor(
  annotation: ImageAnnotation,
  source: PageSize
): { x: number; y: number } {
  const left = annotation.x * source.widthPt;
  const right = (annotation.x + annotation.w) * source.widthPt;
  const bottom = source.heightPt - (annotation.y + annotation.h) * source.heightPt;
  const top = source.heightPt - annotation.y * source.heightPt;
  switch (((annotation.rot % 360) + 360) % 360) {
    case 90:
      return { x: left, y: top };
    case 180:
      return { x: right, y: top };
    case 270:
      return { x: right, y: bottom };
    default:
      return { x: left, y: bottom };
  }
}

function decodeDataUrl(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function drawImageAnnotation(
  page: PDFPage,
  annotation: ImageAnnotation,
  source: PageSize,
  embedded: PDFImage
): void {
  const anchor = imageAnchor(annotation, source);
  page.drawImage(embedded, {
    x: anchor.x,
    y: anchor.y,
    width: annotation.w * source.widthPt,
    height: annotation.h * source.heightPt,
    opacity: clampOpacity(annotation.opacity),
    rotate: degrees(-annotation.rot),
  });
}

function drawWatermark(
  page: PDFPage,
  options: WatermarkOptions,
  font: PDFFont,
  bold: PDFFont,
  sanitize: (value: string) => string
): void {
  const text = sanitize(options.text);
  if (!text.trim()) return;
  const { width, height } = page.getSize();
  const size = Math.max(4, options.size);
  const useBold = options.position === "diagonal-center";
  const activeFont = useBold ? bold : font;
  const textWidth = activeFont.widthOfTextAtSize(text, size);
  const margin = Math.max(0, options.margin);
  const [vertical, horizontal] = options.position.split("-") as [
    "top" | "bottom" | "diagonal",
    string,
  ];
  let x: number;
  let y: number;
  if (vertical === "diagonal") {
    x = width / 2;
    y = height / 2;
  } else {
    x =
      horizontal === "left"
        ? margin
        : horizontal === "right"
          ? width - textWidth - margin
          : (width - textWidth) / 2;
    y = vertical === "top" ? height - margin - size : margin;
  }
  page.drawText(text, {
    x,
    y,
    size,
    font: activeFont,
    color: hexToRgb(options.color),
    opacity: clampOpacity(options.opacity),
    rotate: degrees(options.angle ?? 0),
  });
}

/**
 * Build the final PDF: pages in their current order and rotation, annotations
 * drawn into the unrotated page space, then the watermark stamped on top.
 */
export async function buildEditorPdf(
  input: BuildEditorPdfInput
): Promise<BinaryValue> {
  const { pages, annotations, options } = input;
  if (!pages.length) {
    throw new Error("Nothing to export — add or keep at least one page");
  }

  const out = await PDFDocument.create();
  const sourceCache = new Map<string, PdfLibDocument>();
  for (const docId of new Set(
    pages.map((page) => page.docId).filter(Boolean) as string[]
  )) {
    const value = input.docs[docId];
    if (!value) {
      throw new Error("Source document is missing — reload the file and try again");
    }
    sourceCache.set(
      docId,
      await PDFDocument.load(value.bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      })
    );
  }

  for (const editorPage of pages) {
    if (editorPage.docId === null) {
      out.addPage([editorPage.widthPt, editorPage.heightPt]);
      continue;
    }
    const source = sourceCache.get(editorPage.docId);
    if (!source) {
      throw new Error("Source document is missing — reload the file and try again");
    }
    const [copied] = await out.copyPages(source, [editorPage.index]);
    copied.setRotation(degrees((editorPage.baseRotation + editorPage.rotation) % 360));
    out.addPage(copied);
  }

  const font = await out.embedFont(StandardFonts.Helvetica);
  const bold = await out.embedFont(StandardFonts.HelveticaBold);
  const sanitize = makeSanitizer(font);

  const imageCache = new Map<string, PDFImage>();
  const outPages = out.getPages();
  for (let i = 0; i < pages.length; i++) {
    const editorPage = pages[i];
    const pdfPage = outPages[i];
    for (const annotation of annotations[editorPage.id] ?? []) {
      switch (annotation.type) {
        case "path":
        case "highlight":
          drawPath(pdfPage, annotation, editorPage);
          break;
        case "rect":
        case "ellipse":
          drawShape(pdfPage, annotation, editorPage);
          break;
        case "line":
        case "arrow":
          drawLineOrArrow(pdfPage, annotation, editorPage);
          break;
        case "text":
          drawTextAnnotation(pdfPage, annotation, editorPage, font, sanitize);
          break;
        case "image": {
          let embedded = imageCache.get(annotation.dataUrl);
          if (!embedded) {
            embedded = /image\/png/i.test(annotation.dataUrl.slice(0, 30))
              ? await out.embedPng(decodeDataUrl(annotation.dataUrl))
              : await out.embedJpg(decodeDataUrl(annotation.dataUrl));
            imageCache.set(annotation.dataUrl, embedded);
          }
          drawImageAnnotation(pdfPage, annotation, editorPage, embedded);
          break;
        }
      }
    }
  }

  const watermark = options.watermark;
  if (watermark && watermark.text.trim()) {
    const boldSanitize = makeSanitizer(bold);
    outPages.forEach((pdfPage, index) => {
      if (watermark.skipFirst && index === 0) return;
      drawWatermark(pdfPage, watermark, font, bold, boldSanitize);
    });
  }

  const bytes = await out.save({ useObjectStreams: true });
  return mkPdf(options.filename || "edited.pdf", bytes);
}

/** Test helper: reload a built result for assertions. */
export async function loadEditorResult(value: Value): Promise<PdfLibDocument> {
  return loadPdf(value);
}
