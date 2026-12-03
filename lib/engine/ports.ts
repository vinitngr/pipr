import type { ParamDef, ParamValue, PortDef } from "@/lib/types";
import type { NodeDefinition } from "@/lib/tools/types";

export function defaultsFor(
  def: Pick<NodeDefinition, "params"> | undefined
): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const param of def?.params ?? []) out[param.key] = param.default;
  return out;
}

export function paramPortType(param: ParamDef): "number" | "boolean" | "text" {
  if (param.type === "number" || param.type === "slider") return "number";
  if (param.type === "checkbox") return "boolean";
  return "text";
}

export function resolvePorts(
  value: PortDef[] | ((params: Record<string, ParamValue>) => PortDef[]),
  params: Record<string, ParamValue>
): PortDef[] {
  return typeof value === "function" ? value(params) : value;
}

export function portsForNode(
  node: { params?: Record<string, ParamValue> },
  def: NodeDefinition
): { inputs: PortDef[]; outputs: PortDef[] } {
  const params = { ...defaultsFor(def), ...(node.params ?? {}) };
  const inputs = resolvePorts(def.inputs, params);
  const outputs = resolvePorts(def.outputs, params);
  const paramPorts: PortDef[] = def.noParamPorts
    ? []
    : def.params.map((param) => ({
        key: `$${param.key}`,
        label: param.label,
        type: paramPortType(param),
        optional: true,
        isParam: true,
      }));
  return { inputs: [...inputs, ...paramPorts], outputs };
}

export function coerceParam(
  value: unknown,
  type: "number" | "boolean" | "text"
): ParamValue {
  if (type === "number") {
    const raw = Array.isArray(value) ? value[0] : value;
    return Number(raw);
  }
  if (type === "boolean") {
    return value === true || value === "true" || value === 1;
  }
  return value === undefined || value === null ? "" : String(value);
}

export function defaultInputValue(_type: string): undefined {
  return undefined;
}
