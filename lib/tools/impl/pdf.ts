import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { asText, isBinary } from "@/lib/engine/values";
import { baseName, ensureExtension } from "@/lib/utils/text";
import { randomFrom } from "@/lib/utils/id";
import { mkPdf, needPdf, savePdf, loadPdf, getPdfInfo } from "@/lib/pdf/document";
import {
  extractPages,
  flattenForm,
  insertBlankPages,
  mergePdfs,
  optimizePdf,
  removePages,
  reorderPages,
  rotatePages,
  splitPdf,
} from "@/lib/pdf/pages";
import { drawTextOverlay, type OverlayPosition } from "@/lib/pdf/annotate";
import { pdfFromImages, pdfFromText } from "@/lib/pdf/create";
import { decryptPdf, encryptPdf } from "@/lib/pdf/security";
import {
  extractTextItems,
  matchBoxes,
  stampRedactions,
  redactParams,
} from "@/lib/pdf/redact";

export async function merge(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { pdf: await mergePdfs(inputs.pdfs, String(params.filename || "merged.pdf")) };
}

export async function split(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const mode =
    params.mode === "Every N pages"
      ? "n"
      : params.mode === "Custom ranges"
        ? "ranges"
        : "every";
  return {
    pdfs: await splitPdf(inputs.pdf, {
      mode,
      n: Number(params.n),
      ranges: String(params.ranges ?? ""),
    }),
  };
}

export async function extract(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { pdf: await extractPages(inputs.pdf, String(params.pages ?? "")) };
}

export async function remove(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { pdf: await removePages(inputs.pdf, String(params.pages ?? "")) };
}

export async function rotate(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return {
    pdf: await rotatePages(
      inputs.pdf,
      Number(params.angle) || 90,
      String(params.pages ?? "")
    ),
  };
}

export async function reorder(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return {
    pdf: await reorderPages(
      inputs.pdf,
      String(params.order ?? ""),
      params.reverse === true
    ),
  };
}

export async function insertBlank(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return {
    pdf: await insertBlankPages(
      inputs.pdf,
      String(params.after ?? "last"),
      Number(params.count) || 1
    ),
  };
}

export async function overlayText(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const pdf = await drawTextOverlay(inputs.pdf, {
    text: String(params.text ?? ""),
    size: Number(params.size) || 12,
    color: String(params.color ?? "#444444"),
    opacity: Number(params.opacity ?? 1),
    angle: Number(params.angle) || 0,
    position: String(params.position ?? "diagonal-center") as OverlayPosition,
    margin: Number(params.margin) || 28,
    pages: String(params.pages ?? ""),
    start: Number(params.start) || 1,
    skipFirst: params.skipFirst === true,
  });
  return { pdf };
}

export async function lock(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const file = needPdf(inputs.pdf);
  const userPw = asText(params.userPassword as Value);
  const ownerPw =
    asText(params.ownerPassword as Value) ||
    randomFrom("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", 24);
  if (!userPw) {
    throw new Error(
      "Open password is required (connect a Password Generator or type one)"
    );
  }
  const bytes = await encryptPdf(file.bytes, {
    userPw,
    ownerPw,
    print: params.print === true,
    copy: params.copy === true,
    modify: params.modify === true,
  });
  return { pdf: mkPdf(`${baseName(file.name)}-locked.pdf`, bytes) };
}

export async function unlock(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const file = needPdf(inputs.pdf);
  const bytes = await decryptPdf(file.bytes, asText(params.password as Value));
  return {
    pdf: mkPdf(
      `${baseName(file.name).replace(/-locked$/, "")}-unlocked.pdf`,
      bytes
    ),
  };
}

export async function metadata(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const doc = await loadPdf(inputs.pdf);
  if (params.title) doc.setTitle(asText(params.title as Value));
  if (params.author) doc.setAuthor(asText(params.author as Value));
  if (params.subject) doc.setSubject(asText(params.subject as Value));
  if (params.keywords) {
    doc.setKeywords(
      asText(params.keywords as Value)
        .split(",")
        .map((keyword) => keyword.trim())
        .filter(Boolean)
    );
  }
  doc.setModificationDate(new Date());
  doc.setProducer("Pipr");
  const file = needPdf(inputs.pdf);
  return { pdf: await savePdf(doc, file.name) };
}

export async function info(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  const details = await getPdfInfo(inputs.pdf);
  return { info: details as unknown as Value, pages: details.pages };
}

export async function flatten(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  return { pdf: await flattenForm(inputs.pdf) };
}

export async function optimize(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  return optimizePdf(inputs.pdf);
}

export async function fromImages(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return {
    pdf: await pdfFromImages(inputs.images, {
      pageSize: String(params.pageSize ?? "Fit image"),
      margin: Number(params.margin) || 0,
      filename: String(params.filename || "images.pdf"),
    }),
  };
}

export async function fromText(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const text = String(params.text ?? "");
  if (!text.trim()) {
    throw new Error(
      "Text input is empty — nothing to render. Check the upstream node's output."
    );
  }
  return {
    pdf: await pdfFromText(String(params.title ?? ""), text, {
      fontSize: Number(params.fontSize) || 12,
      pageSize: String(params.pageSize ?? "A4"),
      filename: ensureExtension(String(params.filename || "document.pdf"), ".pdf"),
    }),
  };
}

export async function pdfPreview(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  return { pdf: inputs.pdf };
}

/**
 * Paint opaque boxes over emails / phone numbers / cards / custom words.
 * Visual redaction: the text stays underneath — the description says so.
 */
export async function redact(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const file = needPdf(inputs.pdf);
  const options = redactParams(params);
  if (!options.email && !options.phone && !options.card && !options.words.length && !options.regex) {
    throw new Error("Pick at least one thing to redact — emails, phones, cards or a custom word");
  }
  if (options.regex) new RegExp(options.regex); // throws an honest error when invalid
  const pdfjs = await import("pdfjs-dist");
  const pages = await extractTextItems(pdfjs, file.bytes);
  const boxes = matchBoxes(pages, options);
  if (!boxes.length) {
    throw new Error("Nothing matched — loosen the toggles or check the custom words");
  }
  const out = await stampRedactions(file.bytes, boxes);
  const name = String(params.filename || "").trim() || `${baseName(file.name)}-redacted.pdf`;
  return { pdf: mkPdf(name, out) };
}

/** Re-exported so the editor can hint that this tool handles binary values. */
export const isBinaryValue = isBinary;
