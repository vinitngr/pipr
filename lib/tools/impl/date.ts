import type { ParamValue, Value } from "@/lib/types";

function parseDate(value: Value): Date {
  if (value instanceof Date) return value;
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export async function now(): Promise<Record<string, Value>> {
  const date = new Date();
  return {
    iso: date.toISOString(),
    ms: date.getTime(),
    text: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
      `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

export async function format(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const date = parseDate(inputs.date);
  const format = String(params.format ?? "iso");
  if (format === "iso") return { text: date.toISOString() };
  if (format === "date") {
    return { text: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` };
  }
  if (format === "time") {
    return { text: `${pad(date.getHours())}:${pad(date.getMinutes())}` };
  }
  return { text: date.toString() };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
