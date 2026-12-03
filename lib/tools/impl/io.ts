import type { ParamValue, Value } from "@/lib/types";
import type { ToolContext } from "../types";
import { isListType } from "@/lib/engine/values";
import { getSecret } from "@/lib/secrets";

export async function ioInput(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  context: ToolContext
): Promise<Record<string, Value>> {
  const name = String(params.name ?? "input");
  const type = String(params.valueType ?? "pdf");
  let value = context.extInputs?.[name] as Value | undefined;

  if (Array.isArray(value) && !isListType(type)) value = value[0] as Value;

  if (
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  ) {
    const fallback = params.default;
    if (type === "text") value = String(fallback ?? "");
    else if (type === "number" && fallback !== "") value = Number(fallback);
    else if (type === "boolean") value = fallback === true || fallback === "true";
    else if (type === "json" && fallback) {
      try {
        value = JSON.parse(String(fallback)) as Value;
      } catch {
        throw new Error(
          `Workflow input "${String(params.label || name)}" has an invalid JSON default`
        );
      }
    } else {
      throw new Error(
        `Workflow input "${String(params.label || name)}" (${type}) was not provided`
      );
    }
  }

  if (isListType(type) && !Array.isArray(value)) value = [value];
  if (type === "number") value = Number(value);
  return { value: value as Value };
}

export async function ioOutput(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  return { value: inputs.value };
}

export async function ioSecret(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const name = String(params.name ?? "").trim();
  if (!name) throw new Error("This secret node has no name — set one in the inspector");
  const value = getSecret(name);
  if (!value) {
    const label = String(params.label ?? "").trim();
    throw new Error(
      `This workflow needs the secret “${name}”${label ? ` (${label})` : ""}. ` +
        "Set it in the run panel or Settings — secrets are stored only in this browser and never uploaded."
    );
  }
  return { value };
}

export async function constText(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { text: String(params.value ?? "") };
}

export async function constNumber(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { number: Number(params.value) };
}

export async function constBoolean(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  return { boolean: params.value === true || params.value === "true" };
}
