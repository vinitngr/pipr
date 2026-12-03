import type {
  ParamValue,
  PortDef,
  StoredWorkflow,
  WorkflowGraph,
} from "@/lib/types";
import { coreManifests } from "./manifests";
import { builtinWorkflows } from "./builtins";
import type {
  NodeDefinition,
  ToolManifest,
  ToolRunner,
  RunFn,
} from "./types";
import { defaultsFor, portsForNode, resolvePorts } from "@/lib/engine/ports";
import { asText } from "@/lib/engine/values";

const coreManifestMap = new Map<string, ToolManifest>();
const workflowManifestMap = new Map<string, ToolManifest>();
const builtinMap = new Map<string, StoredWorkflow>();
const userMap = new Map<string, StoredWorkflow>();
const definitionCache = new Map<string, NodeDefinition>();
const runnerCache = new Map<string, Promise<ToolRunner>>();

for (const manifest of coreManifests) {
  coreManifestMap.set(manifest.id, manifest);
}
for (const workflow of builtinWorkflows) {
  builtinMap.set(workflow.id, workflow);
}

function paramsForNode(
  workflow: StoredWorkflow,
  nodeId: string
): Record<string, ParamValue> {
  const node = workflow.nodes.find((item) => item.id === nodeId);
  if (!node) return {};
  const def = coreManifestMap.has(node.type)
    ? coreManifestMap.get(node.type)
    : undefined;
  return { ...defaultsFor(def as unknown as NodeDefinition), ...node.params };
}

function workflowOutputType(
  workflow: StoredWorkflow,
  outputNodeId: string,
  depth = 0
): string {
  if (depth > 6) return "any";
  const incoming = workflow.edges.find(
    (edge) => edge.to === outputNodeId && edge.toPort === "value"
  );
  if (!incoming) return "any";
  const source = workflow.nodes.find((node) => node.id === incoming.from);
  if (!source) return "any";
  const def = resolveNodeDefinition(source.type, depth + 1);
  if (!def) return "any";
  const ports = portsForNode(source, def);
  return ports.outputs.find((port) => port.key === incoming.fromPort)?.type ?? "any";
}

export function deriveWorkflowPorts(workflow: StoredWorkflow): {
  inputs: PortDef[];
  outputs: PortDef[];
} {
  const inputs = workflow.nodes
    .filter((node) => node.type === "io.input")
    .sort((a, b) => a.y - b.y)
    .map((node) => {
      const params = paramsForNode(workflow, node.id);
      const valueType = String(params.valueType || "pdf");
      const label = String(params.label || params.name || "value");
      const required = params.required === true;
      const mask = params.maskInput === true;
      return {
        key: String(params.name || "value"),
        label,
        type: valueType,
        optional: required
          ? false
          : (["text", "number", "boolean"].includes(valueType) &&
              String(params.default ?? "") !== "") ||
            valueType === "text",
        default: String(params.default ?? ""),
        help: params.help ? String(params.help) : undefined,
        mask,
        multiline: params.multiline === true,
      } as PortDef;
    });

  const outputs = workflow.nodes
    .filter((node) => node.type === "io.output")
    .sort((a, b) => a.y - b.y)
    .map((node) => {
      const params = paramsForNode(workflow, node.id);
      return {
        key: String(params.name || "result"),
        label: String(params.label || params.name || "result"),
        type: workflowOutputType(workflow, node.id) as PortDef["type"],
      } as PortDef;
    });

  return { inputs, outputs };
}

export function workflowManifest(workflow: StoredWorkflow): ToolManifest {
  const ports = deriveWorkflowPorts(workflow);
  return {
    id: `wf:${workflow.id}`,
    kind: "workflow",
    name: workflow.name,
    category: "workflow",
    description: workflow.desc || "Composite workflow",
    icon: workflow.icon || "workflow",
    keywords: ["workflow", ...workflow.name.split(/\s+/)],
    runtime: "shared",
    inputs: ports.inputs,
    outputs: ports.outputs,
    params: [],
    load: async () => ({ kind: "workflow", graph: workflow }),
  };
}

function normalizeWorkflowId(id: string): string {
  return id.startsWith("wf:") ? id.slice(3) : id;
}

export function getWorkflow(id: string): StoredWorkflow | undefined {
  const key = normalizeWorkflowId(id);
  return builtinMap.get(key) ?? userMap.get(key);
}

export function getBuiltinWorkflows(): StoredWorkflow[] {
  return [...builtinMap.values()];
}

export function getUserWorkflows(): StoredWorkflow[] {
  return [...userMap.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

function coreNodeDefinition(manifest: ToolManifest): NodeDefinition {
  const run: RunFn = async (inputs, params, context) => {
    const runner = await getRunner(manifest.id);
    if (runner.kind !== "core") {
      throw new Error(`"${manifest.name}" is not a core tool`);
    }
    return runner.run(inputs, params, context);
  };
  return {
    id: manifest.id,
    name: manifest.name,
    category: manifest.category,
    description: manifest.description,
    icon: manifest.icon,
    inputs: manifest.inputs,
    outputs: manifest.outputs,
    params: manifest.params,
    noParamPorts: manifest.noParamPorts,
    run,
  };
}

function workflowNodeDefinition(
  workflow: StoredWorkflow
): NodeDefinition {
  const ports = deriveWorkflowPorts(workflow);
  return {
    id: `wf:${workflow.id}`,
    name: workflow.name,
    category: "workflow",
    description: workflow.desc || "Composite workflow",
    icon: workflow.icon || "workflow",
    inputs: ports.inputs,
    outputs: ports.outputs,
    params: [],
    workflow,
    workflowId: workflow.id,
  };
}

function resolveNodeDefinition(
  type: string,
  depth = 0
): NodeDefinition | null {
  if (definitionCache.has(type)) return definitionCache.get(type)!;
  if (type.startsWith("wf:")) {
    const workflow = getWorkflow(type);
    if (!workflow) return null;
    const definition = workflowNodeDefinition(workflow);
    if (depth < 4) definitionCache.set(type, definition);
    return definition;
  }
  const manifest = coreManifestMap.get(type);
  if (!manifest) return null;
  const definition = coreNodeDefinition(manifest);
  definitionCache.set(type, definition);
  return definition;
}

export function getNodeDefinition(type: string): NodeDefinition | null {
  return resolveNodeDefinition(type);
}

export function getManifest(id: string): ToolManifest | undefined {
  if (id.startsWith("wf:")) {
    const workflow = getWorkflow(id);
    return workflow ? workflowManifest(workflow) : undefined;
  }
  return coreManifestMap.get(id) ?? workflowManifestMap.get(`wf:${id}`);
}

export async function getRunner(id: string): Promise<ToolRunner> {
  const key = id.startsWith("wf:") ? id : id;
  if (runnerCache.has(key)) return runnerCache.get(key)!;
  const manifest = getManifest(id);
  if (!manifest) throw new Error(`Unknown tool "${id}"`);
  const promise = manifest.load();
  runnerCache.set(key, promise);
  return promise;
}

export function listManifests(): ToolManifest[] {
  return dedupeManifests([
    ...coreManifests.filter((manifest) => !manifest.hidden),
    ...getBuiltinWorkflows().map(workflowManifest),
    ...getUserWorkflows().map(workflowManifest),
  ]);
}

export function listAllManifests(): ToolManifest[] {
  return dedupeManifests([
    ...coreManifests,
    ...getBuiltinWorkflows().map(workflowManifest),
    ...getUserWorkflows().map(workflowManifest),
  ]);
}

/** Builtins are registered first, so a user workflow reusing a builtin id is skipped. */
function dedupeManifests(manifests: ToolManifest[]): ToolManifest[] {
  const seen = new Set<string>();
  const out: ToolManifest[] = [];
  for (const manifest of manifests) {
    if (seen.has(manifest.id)) continue;
    seen.add(manifest.id);
    out.push(manifest);
  }
  return out;
}

export function searchManifests(query: string): ToolManifest[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return listManifests();
  return listManifests().filter((manifest) => {
    const haystack = [
      manifest.name,
      manifest.description,
      manifest.category,
      ...(manifest.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function registerUserWorkflows(workflows: StoredWorkflow[]): void {
  const previous = new Set(userMap.keys());
  userMap.clear();
  for (const workflow of workflows) {
    if (workflow.builtin) continue;
    userMap.set(workflow.id, workflow);
    workflowManifestMap.set(`wf:${workflow.id}`, workflowManifest(workflow));
  }
  for (const id of previous) {
    if (!userMap.has(id)) workflowManifestMap.delete(`wf:${id}`);
    runnerCache.delete(`wf:${id}`);
  }
  definitionCache.clear();
  for (const workflow of builtinMap.values()) {
    definitionCache.set(`wf:${workflow.id}`, workflowNodeDefinition(workflow));
  }
}

export function registerUserWorkflow(workflow: StoredWorkflow): void {
  if (workflow.builtin) return;
  userMap.set(workflow.id, workflow);
  workflowManifestMap.set(`wf:${workflow.id}`, workflowManifest(workflow));
  definitionCache.delete(`wf:${workflow.id}`);
  runnerCache.delete(`wf:${workflow.id}`);
}

export function getAllWorkflows(): StoredWorkflow[] {
  return [...getBuiltinWorkflows(), ...getUserWorkflows()];
}

export function getDependentsOf(workflowId: string): StoredWorkflow[] {
  return getUserWorkflows().filter(
    (workflow) =>
      workflow.id !== workflowId &&
      workflow.nodes.some((node) => node.type === `wf:${workflowId}`)
  );
}

export function workflowDependsOn(
  workflowId: string,
  targetId: string,
  seen = new Set<string>()
): boolean {
  if (workflowId === targetId) return true;
  if (seen.has(workflowId)) return false;
  seen.add(workflowId);
  const workflow = getWorkflow(workflowId);
  if (!workflow) return false;
  return workflow.nodes.some(
    (node) =>
      node.type.startsWith("wf:") &&
      workflowDependsOn(node.type.slice(3), targetId, seen)
  );
}

export function outputTypeLabel(type: PortDef["type"], params: Record<string, ParamValue> = {}): string {
  void params;
  return asText(type as unknown as string);
}
