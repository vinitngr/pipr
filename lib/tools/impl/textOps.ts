import type { ParamValue, Value } from "@/lib/types";

export async function trim(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const chars = params.chars ? String(params.chars) : undefined;
  const value = String(inputs.text ?? "");
  return { text: chars ? value.split(new RegExp(`[${escapeChars(chars)}]`)).join("").trim() : value.trim() };
}

export async function split(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const separator = String(params.separator ?? ",");
  const value = String(inputs.text ?? "");
  if (!separator) return { list: [value] as unknown as Value };
  return { list: value.split(separator) as unknown as Value };
}

export async function contains(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const needle = String(params.needle ?? "");
  return { boolean: String(inputs.text ?? "").includes(needle) };
}

export async function lowercase(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  return { text: String(inputs.text ?? "").toLowerCase() };
}

export async function uppercase(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  return { text: String(inputs.text ?? "").toUpperCase() };
}

function escapeChars(value: string): string {
  return value.replace(/[\\^$-]/g, "\\$&");
}
