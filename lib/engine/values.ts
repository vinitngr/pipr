import type { BinaryValue, PortType, Value, ValueType } from "@/lib/types";

export const VALUE_TYPES: ValueType[] = [
  "pdf",
  "image",
  "file",
  "text",
  "number",
  "boolean",
  "json",
  "any",
];

export function isBinary(v: unknown): v is BinaryValue {
  return (
    !!v &&
    typeof v === "object" &&
    "kind" in v &&
    "bytes" in v &&
    (v as BinaryValue).bytes instanceof Uint8Array
  );
}

export function isPdfValue(v: unknown): v is BinaryValue {
  return isBinary(v) && (v.kind === "pdf" || /\.pdf$/i.test(v.name));
}

export function isListType(t: PortType | string): boolean {
  return String(t).endsWith("[]");
}

export function baseType(t: PortType | string): ValueType {
  return String(t).replace("[]", "") as ValueType;
}

export function summarize(v: Value, limit = 80): string {
  if (v === undefined || v === null) return "—";
  if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? "" : "s"}`;
  if (isBinary(v)) return `${v.name} · ${v.bytes.length} bytes`;
  if (typeof v === "object") {
    try {
      return JSON.stringify(v).slice(0, limit);
    } catch {
      return "[object]";
    }
  }
  return String(v).slice(0, limit);
}

/**
 * Turn a loosely typed value into a real list: arrays pass through, strings
 * are parsed as a JSON array when possible, otherwise split per line —
 * "one value per line" is the agreed input syntax everywhere.
 */
export function listFromValue(value: Value): Value[] {
  if (Array.isArray(value)) return value as Value[];
  if (value === undefined || value === null) return [];
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed as Value[];
    } catch {
      // Plain text below.
    }
    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [value];
}

export function asText(v: Value): string {
  if (v === undefined || v === null) return "";
  if (Array.isArray(v)) return v.map((item) => asText(item as Value)).join(", ");
  if (isBinary(v)) return v.name;
  if (typeof v === "object") {
    try {
      return JSON.stringify(v, null, 2);
    } catch {
      return String(v);
    }
  }
  return String(v);
}

/** Parse a user-entered JSON field or return the value unchanged. */
export function parseJsonField(v: unknown): unknown {
  if (typeof v !== "string" || !v.trim()) return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}

export function normalizeOutputs(
  out: Record<string, Value> | undefined
): Record<string, Value> {
  if (!out) return {};
  const result: Record<string, Value> = {};
  for (const [key, value] of Object.entries(out)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}
