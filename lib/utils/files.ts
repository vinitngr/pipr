import type { BinaryValue, StoredFile } from "@/lib/types";
import { uid } from "./id";

export async function fileToStored(
  file: File,
  source = "upload"
): Promise<StoredFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isImage = (file.type || "").startsWith("image/");
  return {
    id: uid(12),
    kind: isPdf ? "pdf" : isImage ? "image" : "file",
    name: file.name,
    mime:
      file.type || (isPdf ? "application/pdf" : "application/octet-stream"),
    size: bytes.length,
    bytes,
    createdAt: Date.now(),
    source,
  };
}

export function storedToValue(file: StoredFile): BinaryValue {
  return {
    kind: file.kind,
    name: file.name,
    mime: file.mime,
    bytes: file.bytes,
  };
}

export function fileMatchesPort(
  file: Pick<StoredFile, "kind">,
  portType: string
): boolean {
  const base = portType.replace("[]", "");
  if (base === "any") return true;
  if (base === "file") return true;
  return file.kind === base;
}

export function acceptForType(portType: string): string {
  const base = portType.replace("[]", "");
  if (base === "pdf") return "application/pdf,.pdf";
  if (base === "image") return "image/*";
  return "";
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
