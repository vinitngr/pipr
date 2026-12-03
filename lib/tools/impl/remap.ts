import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { isBinary } from "@/lib/engine/values";

/** Parse mapping lines like `old = new`, `old -> new` or `old: new`. */
export function parseMapping(raw: string): [string, string][] {
  const pairs: [string, string][] = [];
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*([\w.-]+)\s*(?:=|->|:)\s*([\w.-]+)\s*$/.exec(line);
    if (match) pairs.push([match[1], match[2]]);
  }
  return pairs;
}

/**
 * Rename the keys of a JSON object (or wrap a single value under a new name)
 * so downstream templates can reference variables by friendly names.
 * Unknown keys are passed through untouched.
 */
export async function remap(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  _context: ToolContext
): Promise<Record<string, Value>> {
  const pairs = parseMapping(String(params.mapping ?? ""));
  if (!pairs.length) {
    throw new Error("Add at least one mapping line: oldName = newName");
  }

  // Single value mode: wrap it under the first target name.
  if (
    inputs.value !== undefined &&
    inputs.value !== "" &&
    !Array.isArray(inputs.value)
  ) {
    const target = pairs[0][1];
    return { json: { [target]: inputs.value } as Value };
  }

  let source: unknown = inputs.json;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      throw new Error("Connect a JSON object (or valid JSON text) to rename");
    }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("Connect a JSON object to rename");
  }

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    const target = pairs.find(([from]) => from === key);
    out[target ? target[1] : key] = isBinary(value as Value)
      ? (value as { name: string }).name
      : value;
  }
  return { json: out as Value };
}
