"use client";

import { PDFDocument } from "pdf-lib";
import type { BinaryValue } from "@/lib/types";
import { mkFile, mkPdf } from "@/lib/pdf/document";
import { pdfFromImages } from "@/lib/pdf/create";
import { uid } from "@/lib/utils/id";
import type { EditorDoc, EditorPage } from "./types";

export interface LoadFilesResult {
  docs: EditorDoc[];
  pages: EditorPage[];
  errors: string[];
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/**
 * Load dropped/picked files into editor documents. PDFs are read directly;
 * image files are converted to a full-bleed PDF (one page per image) so every
 * page goes through the same pipeline afterwards.
 */
export async function loadEditorFiles(files: File[]): Promise<LoadFilesResult> {
  const docs: EditorDoc[] = [];
  const pages: EditorPage[] = [];
  const errors: string[] = [];

  const pdfFiles: File[] = [];
  const imageFiles: File[] = [];
  for (const file of files) {
    if (isPdfFile(file)) pdfFiles.push(file);
    else if (file.type.startsWith("image/")) imageFiles.push(file);
    else errors.push(`"${file.name}" is not a PDF or image`);
  }

  for (const file of pdfFiles) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      if (doc.isEncrypted) {
        errors.push(
          `"${file.name}" is password protected. Unlock it first with the Unlock PDF tool.`
        );
        continue;
      }
      const docId = uid();
      const docPages: EditorPage[] = doc.getPages().map((page, index) => ({
        id: uid(),
        docId,
        index,
        widthPt: page.getWidth(),
        heightPt: page.getHeight(),
        baseRotation: page.getRotation().angle ?? 0,
        rotation: 0,
      }));
      docs.push({ id: docId, name: file.name, bytes });
      pages.push(...docPages);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/encrypt/i.test(message)) {
        errors.push(
          `"${file.name}" is password protected. Unlock it first with the Unlock PDF tool.`
        );
      } else {
        errors.push(`Could not read "${file.name}"`);
      }
    }
  }

  if (imageFiles.length) {
    try {
      const images: BinaryValue[] = [];
      for (const file of imageFiles) {
        images.push(mkFile(file.name, file.type, new Uint8Array(await file.arrayBuffer())));
      }
      const pdf = await pdfFromImages(images, { margin: 0 });
      const doc = await PDFDocument.load(pdf.bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const docId = uid();
      docs.push({ id: docId, name: pdf.name, bytes: pdf.bytes });
      doc.getPages().forEach((page, index) => {
        pages.push({
          id: uid(),
          docId,
          index,
          widthPt: page.getWidth(),
          heightPt: page.getHeight(),
          baseRotation: 0,
          rotation: 0,
        });
      });
    } catch {
      errors.push("Could not read the selected images");
    }
  }

  return { docs, pages, errors };
}

/** Build the working set for a single already-loaded PDF value. */
export async function loadEditorDoc(
  name: string,
  bytes: Uint8Array
): Promise<{ doc: EditorDoc; pages: EditorPage[] }> {
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  if (doc.isEncrypted) {
    throw new Error("This PDF is password protected. Unlock it first with the Unlock PDF tool.");
  }
  const docId = uid();
  const pages: EditorPage[] = doc.getPages().map((page, index) => ({
    id: uid(),
    docId,
    index,
    widthPt: page.getWidth(),
    heightPt: page.getHeight(),
    baseRotation: page.getRotation().angle ?? 0,
    rotation: 0,
  }));
  return { doc: { id: docId, name, bytes }, pages };
}

/** Wrap raw bytes as an editor doc without parsing (used after export). */
export function docFromBytes(name: string, bytes: Uint8Array): EditorDoc {
  return { id: uid(), name, bytes: mkPdf(name, bytes).bytes };
}
