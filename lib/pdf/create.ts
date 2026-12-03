import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Value, BinaryValue } from "@/lib/types";
import { asText, isBinary } from "@/lib/engine/values";
import { baseName, ensureExtension } from "@/lib/utils/text";
import { makeSanitizer, wrapText } from "./annotate";
import { PAGE_SIZES, savePdf } from "./document";

export async function pdfFromText(
  title: string,
  text: string,
  options: {
    fontSize?: number;
    pageSize?: string;
    filename?: string;
  } = {}
): Promise<BinaryValue> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const sanitize = makeSanitizer(font);
  const [width, height] = PAGE_SIZES[options.pageSize ?? "A4"] ?? PAGE_SIZES.A4;
  const margin = 56;
  const maxWidth = width - 2 * margin;
  const fontSize = Math.max(6, Number(options.fontSize) || 12);
  const lineHeight = fontSize * 1.45;
  let page = doc.addPage([width, height]);
  let y = height - margin;

  const line = (
    value: string,
    chosenFont: typeof font,
    size: number,
    gap: number
  ) => {
    if (y - gap < margin) {
      page = doc.addPage([width, height]);
      y = height - margin;
    }
    page.drawText(value, {
      x: margin,
      y: y - size,
      size,
      font: chosenFont,
      color: rgb(0.1, 0.1, 0.12),
    });
    y -= gap;
  };

  const heading = asText(title).trim();
  if (heading) {
    for (const value of wrapText(
      sanitize(heading.replace(/\s+/g, " ")),
      bold,
      fontSize * 1.9,
      maxWidth
    )) {
      line(value, bold, fontSize * 1.9, fontSize * 2.5);
    }
    y -= fontSize;
  }

  for (const raw of asText(text).split(/\r?\n/)) {
    const paragraph = sanitize(raw);
    if (!paragraph.trim()) {
      y -= lineHeight;
      continue;
    }
    for (const value of wrapText(paragraph, font, fontSize, maxWidth)) {
      line(value, font, fontSize, lineHeight);
    }
  }

  doc.setTitle(heading || "Document");
  doc.setProducer("Pipr");
  const filename = ensureExtension(
    asText(options.filename) || "document.pdf",
    ".pdf"
  );
  return savePdf(doc, filename);
}

export async function pdfFromImages(
  values: Value,
  options: {
    pageSize?: string;
    margin?: number;
    filename?: string;
  } = {}
): Promise<BinaryValue> {
  if (!Array.isArray(values) || !values.length) throw new Error("No images");
  const doc = await PDFDocument.create();
  const margin = Math.max(0, Number(options.margin) || 0);
  const pageSize = options.pageSize ?? "Fit image";

  for (const value of values) {
    if (!isBinary(value)) throw new Error("Expected image files");
    let bytes = value.bytes;
    let embedded;

    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;

    if (!isPng && !isJpeg) {
      if (typeof document === "undefined") {
        throw new Error(
          "Converting this image format requires a browser (JPG/PNG are supported everywhere)"
        );
      }
      const bitmap = await createImageBitmap(
        new Blob([bytes as unknown as BlobPart])
      );
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create a canvas context");
      context.drawImage(bitmap, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!blob) throw new Error("Could not convert image");
      bytes = new Uint8Array(await blob.arrayBuffer());
      embedded = await doc.embedPng(bytes);
    } else {
      embedded = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    }

    const [width, height] =
      pageSize === "Fit image"
        ? [embedded.width + 2 * margin, embedded.height + 2 * margin]
        : (PAGE_SIZES[pageSize] ?? PAGE_SIZES.A4);

    const scale = Math.min(
      (width - 2 * margin) / embedded.width,
      (height - 2 * margin) / embedded.height,
      pageSize === "Fit image" ? 1 : Number.POSITIVE_INFINITY
    );
    const page = doc.addPage([width, height]);
    page.drawImage(embedded, {
      x: (width - embedded.width * scale) / 2,
      y: (height - embedded.height * scale) / 2,
      width: embedded.width * scale,
      height: embedded.height * scale,
    });
  }

  const filename = ensureExtension(
    options.filename || "images.pdf",
    ".pdf"
  );
  return savePdf(doc, filename);
}

export function imagePdfStem(name: string): string {
  return baseName(name);
}
