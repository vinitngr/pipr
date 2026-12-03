import type { ParamValue, Value } from "@/lib/types";

/**
 * Strips a markdown code fence such as ```json … ``` or ``` … ``` that models
 * like Gemini/ChatGPT often wrap their JSON in. Returns the inner payload, or
 * the original string when no fence is present.
 */
export function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n?```$/.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

export async function stringify(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const indent = Math.max(0, Math.min(8, Number(params.indent) || 0));
  const value = inputs.value;
  return {
    text: JSON.stringify(value, (_key, val) => {
      if (typeof val === "undefined") return null;
      if (typeof val === "bigint") return val.toString();
      return val;
    }, indent),
  };
}

export async function parse(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  const raw = inputs.text;
  if (typeof raw !== "string") return { json: raw as Value };
  try {
    return { json: JSON.parse(stripCodeFence(raw)) as Value };
  } catch {
    throw new Error(
      `Could not parse JSON — ${raw.length > 80 ? `${raw.slice(0, 80)}…` : raw}`
    );
  }
}
