"use client";

export function downloadBytes(
  bytes: Uint8Array,
  name: string,
  mime = "application/octet-stream"
): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function openBytes(
  bytes: Uint8Array,
  mime = "application/pdf"
): string | null {
  if (typeof window === "undefined") return null;
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return url;
}

export async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value);
}
