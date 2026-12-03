import type { ParamValue, Value } from "@/lib/types";
import { isBinary } from "@/lib/engine/values";
import { compressPdf, formatSavings } from "@/lib/pdf/compress";

/**
 * PDF compressor: re-renders pages at a chosen quality/DPI so scanned and
 * image-heavy files actually get smaller. Browser-only (pdf.js + canvas).
 */
export async function compress(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  if (!isBinary(inputs.pdf)) throw new Error("Connect a PDF to compress");
  const { pdf, originalSize, newSize } = await compressPdf(inputs.pdf.bytes, {
    quality: Number(params.quality ?? 0.6),
    dpi: Number(params.dpi ?? 110),
    grayscale: params.grayscale === true,
    filename: String(params.filename || "compressed.pdf"),
  });
  return { pdf, saved: formatSavings(originalSize, newSize) };
}
