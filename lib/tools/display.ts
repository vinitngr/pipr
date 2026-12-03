import type { PortDef } from "@/lib/types";
import type { ToolManifest } from "./types";
import { resolvePorts } from "@/lib/engine/ports";

/** Strip non-serializable fields so manifests can cross the server/client boundary. */
export type ClientManifest = Omit<ToolManifest, "load">;

export function toClientManifest(manifest: ToolManifest): ClientManifest {
  const { load: _load, inputs, outputs, ...rest } = manifest;
  void _load;
  return {
    ...rest,
    inputs: typeof inputs === "function" ? resolvePorts(inputs, {}) : inputs,
    outputs: typeof outputs === "function" ? resolvePorts(outputs, {}) : outputs,
  };
}

export function manifestPorts(manifest: ToolManifest): {
  inputs: PortDef[];
  outputs: PortDef[];
} {
  return {
    inputs: resolvePorts(manifest.inputs, {}),
    outputs: resolvePorts(manifest.outputs, {}),
  };
}

export function workflowRawId(type: string): string {
  return type.startsWith("wf:") ? type.slice(3) : type;
}

export function manifestHref(manifest: ToolManifest): string {
  if (manifest.kind === "workflow") {
    return `/workflows/${workflowRawId(manifest.id)}`;
  }
  return `/tools/${encodeURIComponent(manifest.id)}`;
}

export function manifestRunHref(manifest: ToolManifest): string {
  if (manifest.kind === "workflow") {
    return `/workflows/${workflowRawId(manifest.id)}/run`;
  }
  return `/tools/${encodeURIComponent(manifest.id)}`;
}
