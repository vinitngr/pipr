import type { ParamValue, Value } from "@/lib/types";
import { markdownToHtml, markdownToPdf } from "@/lib/pdf/markdown";

/** Markdown text: prefer the wired input, fall back to the field. */
function markdownFrom(inputs: Record<string, Value>, params: Record<string, ParamValue>): string {
  const wired = inputs.markdown;
  const empty = wired === undefined || wired === null || wired === "";
  return String(empty ? params.markdown ?? "" : wired);
}

export async function mdToPdf(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const pdf = await markdownToPdf(markdownFrom(inputs, params), {
    css: String(params.css ?? ""),
    filename: String(params.filename || "document.pdf"),
    margin: Number(params.margin) || 0,
  });
  return { pdf };
}

export async function mdToHtml(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return {
    html: markdownToHtml(markdownFrom(inputs, params), String(params.css ?? "")),
  };
}
