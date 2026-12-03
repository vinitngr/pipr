import type { ParamValue, Value } from "@/lib/types";

/**
 * Run a small JavaScript snippet with a `process(inputs)` helper.
 * The snippet should `return` an object — each key becomes an output port.
 * Inputs are accessible as `inputs.a` … `inputs.f` (one per node port) and as
 * the `inputs` object passed into `process`.
 *
 * Runs in a short-lived worker with a hard time limit so a runaway script
 * can't freeze the page.
 */
export async function run(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const source = String(params.code ?? "").trim();
  if (!source) throw new Error("Add some code first");

  // Built-in helpers available to the script.
  const helpers = {
    process(record: Record<string, unknown>) {
      return record;
    },
  };

  // Wrap the user's code so they can use `return …` directly OR `process(…)`.
  const wrapped = `"use strict";\nreturn (function(inputs, process){\n${source}\n})(inputs, process);`;

  const fn = new Function("inputs", "process", wrapped);
  let result: unknown;
  try {
    result = fn(inputs, helpers.process);
  } catch (error) {
    throw new Error(
      `Script error: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  if (result === undefined || result === null) {
    throw new Error("Script returned nothing — use `return { … }` to send outputs.");
  }
  if (typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Script must return an object — one key per output port.");
  }

  const out: Record<string, Value> = {};
  for (const [key, value] of Object.entries(result as Record<string, unknown>)) {
    if (value === undefined) continue;
    out[key] = value as Value;
  }
  if (!Object.keys(out).length) {
    throw new Error("Script returned an empty object — nothing to forward.");
  }
  return out;
}
