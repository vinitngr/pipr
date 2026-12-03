import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { base64ToBytes, bytesToBase64 } from "@/lib/utils/bytes";
import { isBinary } from "@/lib/engine/values";
import type { BinaryKind, BinaryValue, PortDef } from "@/lib/types";

const DATA_URL = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/;

export function inferKind(mime: string): BinaryKind {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  return "file";
}

export function inferPortType(mime: string): PortDef["type"] {
  const kind = inferKind(mime);
  if (kind === "pdf") return "pdf";
  if (kind === "image") return "image";
  return "file";
}

export function defaultNameForMime(mime: string): string {
  switch (mime) {
    case "application/pdf":
      return "file.pdf";
    case "image/png":
      return "image.png";
    case "image/jpeg":
      return "image.jpg";
    case "image/webp":
      return "image.webp";
    case "image/svg+xml":
      return "image.svg";
    case "text/plain":
      return "file.txt";
    case "application/json":
      return "file.json";
    default:
      return "file.bin";
  }
}

export async function base64ToFile(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  _context: ToolContext = {}
): Promise<Record<string, Value>> {
  const raw = String(inputs.text ?? "");
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("The base64 input is empty");

  let payload = trimmed;
  let detectedMime: string | null = null;
  const match = DATA_URL.exec(trimmed);
  if (match) {
    detectedMime = (match[1] ?? "").trim() || null;
    payload = match[3] ?? "";
  }

  const fallbackMime = String(params.mime ?? "application/pdf").trim() || "application/pdf";
  const mime = detectedMime ?? fallbackMime;
  const filenameInput = String(params.filename ?? "").trim();
  const filename = filenameInput || defaultNameForMime(mime);

  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(payload.replace(/\s+/g, ""));
  } catch (error) {
    throw new Error(
      `Could not decode base64: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  if (!bytes.length) throw new Error("Base64 decoded to zero bytes");

  const file: BinaryValue = { kind: inferKind(mime), name: filename, mime, bytes };
  return { file };
}

export async function fileToBase64(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  _context: ToolContext = {}
): Promise<Record<string, Value>> {
  const file = isBinary(inputs.file) ? inputs.file : null;
  if (!file) throw new Error("Connect a file (PDF, image, binary) to the file input");
  const encoded = bytesToBase64(file.bytes);
  const text = params.dataUrl
    ? `data:${file.mime || "application/octet-stream"};base64,${encoded}`
    : encoded;
  return { text };
}
