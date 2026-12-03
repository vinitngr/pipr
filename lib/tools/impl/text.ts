import type { ParamValue, Value } from "@/lib/types";
import { asText, isBinary, listFromValue } from "@/lib/engine/values";
import { getPath, renderTemplate } from "@/lib/utils/template";
import { slugify, titleCase } from "@/lib/utils/text";
import { stripCodeFence } from "@/lib/tools/impl/json";
import { toHex } from "@/lib/utils/bytes";

export async function template(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { text: renderTemplate(String(params.template ?? ""), inputs) };
}

export async function replace(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const source = asText(inputs.text);
  const find = String(params.find ?? "");
  const replacement = String(params.replace ?? "");
  if (!find) return { text: source };
  if (params.regex) {
    return { text: source.replace(new RegExp(find, "g"), replacement) };
  }
  return { text: source.split(find).join(replacement) };
}

export async function changeCase(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const source = asText(inputs.text);
  switch (params.mode) {
    case "upper":
      return { text: source.toUpperCase() };
    case "lower":
      return { text: source.toLowerCase() };
    case "title":
      return { text: titleCase(source) };
    default:
      return { text: slugify(source) };
  }
}

export async function hash(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const data = isBinary(inputs.data)
    ? inputs.data.bytes
    : new TextEncoder().encode(asText(inputs.data));
  const algorithm = String(params.algorithm ?? "SHA-256");
  const digest = await crypto.subtle.digest(
    algorithm,
    data as unknown as BufferSource
  );
  return { text: toHex(new Uint8Array(digest)) };
}

export async function jsonGet(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  let value = inputs.json;
  if (typeof value === "string") {
    try {
      value = JSON.parse(stripCodeFence(value)) as Value;
    } catch {
      // leave as-is
    }
  }
  return { value: (getPath(value, String(params.path ?? "")) ?? null) as Value };
}

export async function jsonBuild(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const keys = String(params.keys ?? "a,b,c,d,e,f")
    .split(",")
    .map((key) => key.trim());
  const object: Record<string, unknown> = {};
  ["a", "b", "c", "d", "e", "f"].forEach((key, index) => {
    if (inputs[key] !== undefined) {
      object[keys[index] || key] = isBinary(inputs[key])
        ? {
            name: (inputs[key] as { name: string }).name,
            bytes: (inputs[key] as { bytes: Uint8Array }).bytes.length,
          }
        : inputs[key];
    }
  });
  return { json: object as Value };
}

// --------------------------------------------------------------- glue nodes

function asObject(value: Value | undefined, label: string): Record<string, Value> {
  if (value === undefined || value === "") return {};
  if (typeof value === "object" && !Array.isArray(value) && !isBinary(value)) {
    return value as Record<string, Value>;
  }
  try {
    const parsed = JSON.parse(String(value));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, Value>;
    }
  } catch {
    // fall through to the honest error
  }
  throw new Error(`${label} is not a JSON object`);
}

/** Shallow-merges two JSON objects — b wins on conflicts. */
export async function jsonMerge(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  const a = asObject(inputs.a, "Input a");
  const b = asObject(inputs.b, "Input b");
  return { merged: { ...a, ...b } as Value };
}

/** Takes a window of a list: `start` + `count` (count < 0 means to the end). */
export async function listSlice(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const items = listFromValue(inputs.items);
  const start = Math.max(0, Math.floor(Number(params.start) || 0));
  const rawCount = Math.floor(Number(params.count));
  const count = Number.isFinite(rawCount) ? rawCount : -1;
  const slice = count < 0 ? items.slice(start) : items.slice(start, start + count);
  const rest =
    count < 0
      ? []
      : items.filter((_, index) => index < start || index >= start + count);
  return { items: slice as Value[], rest: rest as Value[] };
}

/** Membership check for lists: `has` plus the zero-based index (-1 if missing). */
export async function listContains(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const items = listFromValue(inputs.items);
  const needle = inputs.value;
  const contains = String(params.match ?? "Exact item").toLowerCase() === "contains";
  const ignoreCase = params.ignoreCase === true;
  const normalize = (value: unknown): string => {
    const text =
      value === undefined || value === null ? "" : asText(value as Value);
    return ignoreCase ? text.toLowerCase() : text;
  };
  const needleText = needle === undefined ? undefined : normalize(needle);
  const index =
    contains && needleText !== undefined
      ? items.findIndex((item) => normalize(item).includes(needleText))
      : items.findIndex(
          (item) => item === needle || normalize(item) === needleText
        );
  return { has: index >= 0, index };
}

/** Removes duplicate items, keeping the first occurrence of each. */
export async function listUnique(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  const items = listFromValue(inputs.items);
  const seen = new Set<string>();
  const unique: Value[] = [];
  for (const item of items) {
    const key = typeof item === "object" ? JSON.stringify(item) : asText(item);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return { items: unique as Value[] };
}

/** Percent-encodes (or decodes) text for safe use in URLs and query strings. */
export async function uri(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const value = String(inputs.text ?? "");
  if (String(params.mode ?? "encode").toLowerCase() === "decode") {
    try {
      return { text: decodeURIComponent(value) };
    } catch {
      throw new Error("Not valid percent-encoded text");
    }
  }
  return { text: encodeURIComponent(value) };
}

/** Pads text to a fixed width — zero-padding IDs, aligning columns. */
export async function pad(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const value = String(inputs.text ?? "");
  const width = Math.min(256, Math.max(0, Math.floor(Number(params.width) || 0)));
  const char = String(params.char ?? "0").charAt(0) || "0";
  const padded =
    String(params.side ?? "Start").toLowerCase() === "end"
      ? value.padEnd(width, char)
      : value.padStart(width, char);
  return { text: padded };
}
