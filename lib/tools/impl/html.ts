import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { htmlToPdf } from "@/lib/pdf/html";

/**
 * Substitute {{key}} placeholders in a template. The variables value can be
 * any shape: a JSON object, JSON typed or pasted as text, lines like
 * `name = value`, or a list of any of those. Objects and arrays stringify
 * into readable JSON instead of "[object Object]".
 */
export function renderVariables(
  template: string,
  variables: unknown
): string {
  const lookup = new Map<string, string>();

  const setValue = (key: string, value: unknown): void => {
    if (value === null || value === undefined) {
      lookup.set(key, "");
    } else if (typeof value === "object") {
      lookup.set(key, JSON.stringify(value));
    } else {
      lookup.set(key, String(value));
    }
  };

  const collect = (value: unknown): void => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      for (const item of value) collect(item);
      return;
    }
    if (typeof value === "object") {
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        setValue(key, val);
      }
      return;
    }
    const text = String(value).trim();
    if (!text) return;
    // JSON typed or pasted as text: {"client": "Ada"} works like the object.
    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (parsed && typeof parsed === "object") {
          collect(parsed);
          return;
        }
      } catch {
        // Not JSON — fall through to line parsing.
      }
    }
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([\w.-]+)\s*[=:]\s*(.+)$/.exec(line);
      if (match) setValue(match[1], match[2].trim());
    }
  };

  collect(variables);
  return String(template ?? "").replace(
    /\{\{\s*([\w.-]+)\s*\}\}/g,
    (match, key: string) => lookup.get(key) ?? match
  );
}

/**
 * A wired Variables input wins — but only when the user actually put
 * something in it. An empty string or empty list falls back to the
 * Variables field so the two never fight.
 */
export function resolveVariables(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): unknown {
  const wired = inputs.variables;
  const empty =
    wired === undefined ||
    wired === null ||
    wired === "" ||
    (Array.isArray(wired) && wired.length === 0);
  return empty ? params.variables ?? {} : wired;
}

export async function htmlTemplate(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const html = renderVariables(
    String(params.html ?? ""),
    resolveVariables(inputs, params)
  );
  return { html };
}

export async function htmlToPdfTool(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  _context: ToolContext
): Promise<Record<string, Value>> {
  const html = renderVariables(
    String(params.html ?? ""),
    resolveVariables(inputs, params)
  );
  const pdf = await htmlToPdf(html, {
    filename: String(params.filename || "document.pdf"),
    margin: Number(params.margin) || 0,
  });
  return { pdf };
}

export async function htmlPreview(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const raw = inputs.html !== undefined && inputs.html !== "" ? inputs.html : params.html;
  return { html: String(raw ?? "") };
}
