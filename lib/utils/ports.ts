import type { PortDef, PortType, Value } from "@/lib/types";
import { isBinary } from "@/lib/engine/values";

const TYPE_LABELS: Record<string, string> = {
  pdf: "PDF",
  image: "Image",
  file: "File",
  text: "Text",
  number: "Number",
  boolean: "Boolean",
  json: "JSON",
  any: "Any",
};

export function portTypeLabel(type: string): string {
  const list = type.endsWith("[]");
  const base = type.replace("[]", "");
  const name = TYPE_LABELS[base] ?? "Value";
  return list ? `${name} list` : name;
}

export function isListPort(type: PortType | string): boolean {
  return type.endsWith("[]");
}

export function baseType(type: PortType | string): string {
  return type.replace("[]", "");
}

export function isBinaryPort(type: string): boolean {
  return ["pdf", "image", "file"].includes(baseType(type));
}

/** Does this value satisfy the port's type? Used to validate before a run. */
export function valueMatchesPort(value: Value, port: PortDef): boolean {
  if (value === undefined || value === null) return false;
  if (port.type.endsWith("[]")) {
    return Array.isArray(value)
      ? value.length > 0
      : isBinary(value) || typeof value !== "object";
  }
  if (isBinaryPort(port.type)) return isBinary(value);
  if (port.type === "boolean") return typeof value === "boolean";
  if (typeof value === "string" && value === "" && !port.optional) return false;
  return true;
}

/** Turn a port default (usually a string) into a typed value. */
export function coerceDefaultValue(
  type: PortType | string,
  raw: unknown
): Value {
  const base = baseType(type);
  if (base === "number") return Number(raw);
  if (base === "boolean") return raw === true || raw === "true";
  if (base === "json") {
    try {
      return JSON.parse(String(raw)) as Value;
    } catch {
      return String(raw ?? "");
    }
  }
  return String(raw ?? "");
}
