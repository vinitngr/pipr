import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { evaluateMath } from "@/lib/utils/math";

const VAR_KEYS = ["a", "b", "c", "d", "e", "f"] as const;

export async function calculate(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  _context: ToolContext
): Promise<Record<string, Value>> {
  const expression = String(params.expression ?? "").trim();
  if (!expression) throw new Error("Add an expression, e.g. a + b * 2");

  const vars: Record<string, number> = {};
  for (const key of VAR_KEYS) {
    const raw = inputs[key];
    if (raw === undefined || raw === null || raw === "") continue;
    if (Array.isArray(raw)) {
      throw new Error(`Variable ${key} must be a single number`);
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      throw new Error(`Variable ${key} must be a number (got "${String(raw)}")`);
    }
    vars[key] = num;
  }

  return { number: evaluateMath(expression, vars) };
}
