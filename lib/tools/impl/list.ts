import type { ParamValue, Value } from "@/lib/types";
import { listFromValue } from "@/lib/engine/values";

function asList(value: Value): unknown[] {
  return listFromValue(value);
}

export async function length(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  return { number: asList(inputs.list).length };
}

export async function first(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  const list = asList(inputs.list);
  return { value: list[0] as Value };
}

export async function last(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  const list = asList(inputs.list);
  return { value: list[list.length - 1] as Value };
}

export async function join(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const sep = String(params.separator ?? ", ");
  const list = asList(inputs.list);
  return { text: list.map((item) => (item === null || item === undefined ? "" : String(item))).join(sep) };
}

export async function reverse(inputs: Record<string, Value>): Promise<Record<string, Value>> {
  return { list: [...asList(inputs.list)].reverse() as Value };
}

export async function sort(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const list = [...asList(inputs.list)];
  const order = params.order === "desc" ? -1 : 1;
  list.sort((a, b) => {
    if (typeof a === "number" && typeof b === "number") return (a - b) * order;
    return String(a).localeCompare(String(b)) * order;
  });
  return { list: list as Value };
}
