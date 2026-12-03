import type { WorkflowGraph } from "@/lib/types";
import type { NodeDefinition } from "@/lib/tools/types";
import { areTypesCompatible } from "./compatibility";
import { defaultsFor, portsForNode } from "./ports";

export function topologicalOrder(graph: WorkflowGraph): string[] {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const edges = graph.edges.filter(
    (edge) => byId.has(edge.from) && byId.has(edge.to)
  );
  const indegree = new Map(graph.nodes.map((node) => [node.id, 0]));
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
    const list = adjacency.get(edge.from) ?? [];
    list.push(edge.to);
    adjacency.set(edge.from, list);
  }
  const queue = graph.nodes
    .filter((node) => (indegree.get(node.id) ?? 0) === 0)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((node) => node.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const target of adjacency.get(id) ?? []) {
      const next = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, next);
      if (next === 0) queue.push(target);
    }
  }
  if (order.length !== graph.nodes.length) {
    throw new Error("Workflow contains a cycle");
  }
  return order;
}

export function detectCycle(graph: WorkflowGraph): boolean {
  try {
    topologicalOrder(graph);
    return false;
  } catch {
    return true;
  }
}

export interface ValidationOptions {
  resolve: (type: string) => NodeDefinition | null;
  dependsOn?: (workflowId: string) => boolean;
}

/** Returns human-readable problems; an empty array means the graph is valid. */
export function validateWorkflow(
  graph: WorkflowGraph,
  options: ValidationOptions
): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();

  for (const node of graph.nodes) {
    if (ids.has(node.id)) issues.push(`Duplicate node id "${node.id}"`);
    ids.add(node.id);
    const def = options.resolve(node.type);
    if (!def) {
      issues.push(`Unknown node type "${node.type}"`);
      continue;
    }
    if (node.type === "io.input" || node.type === "io.output") {
      const name = String(node.params.name ?? "").trim();
      if (!name) issues.push(`${def.name}: name is required`);
    }
  }

  for (const edge of graph.edges) {
    const from = graph.nodes.find((node) => node.id === edge.from);
    const to = graph.nodes.find((node) => node.id === edge.to);
    if (!from || !to) {
      issues.push(`Edge "${edge.id}" references a missing node`);
      continue;
    }
    const fromDef = options.resolve(from.type);
    const toDef = options.resolve(to.type);
    if (!fromDef || !toDef) continue;
    const fromPorts = portsForNode(from, fromDef).outputs;
    const toPorts = portsForNode(to, toDef).inputs;
    const output = fromPorts.find((port) => port.key === edge.fromPort);
    const input = toPorts.find((port) => port.key === edge.toPort);
    if (!output) {
      issues.push(
        `${fromDef.name}: unknown output "${edge.fromPort}"`
      );
      continue;
    }
    if (!input) {
      issues.push(`${toDef.name}: unknown input "${edge.toPort}"`);
      continue;
    }
    if (!areTypesCompatible(output.type, input.type)) {
      issues.push(
        `Cannot connect ${output.type} to ${input.type} (${fromDef.name} → ${toDef.name})`
      );
    }
  }

  const inputNames = new Set<string>();
  const outputNames = new Set<string>();
  for (const node of graph.nodes) {
    if (node.type === "io.input") {
      const name = String(node.params.name ?? "").trim();
      if (inputNames.has(name)) issues.push(`Duplicate workflow input "${name}"`);
      inputNames.add(name);
    }
    if (node.type === "io.output") {
      const name = String(node.params.name ?? "").trim();
      if (outputNames.has(name))
        issues.push(`Duplicate workflow output "${name}"`);
      outputNames.add(name);
    }
  }

  if (options.dependsOn) {
    for (const node of graph.nodes) {
      if (node.type.startsWith("wf:")) {
        const workflowId = node.type.slice(3);
        if (options.dependsOn(workflowId)) {
          issues.push("Workflow depends on itself (directly or indirectly)");
        }
      }
    }
  }

  try {
    topologicalOrder(graph);
  } catch {
    issues.push("Workflow contains a cycle");
  }

  return [...new Set(issues)];
}

export function defaultsForNode(
  type: string,
  resolve: (type: string) => NodeDefinition | null
): Record<string, string | number | boolean> {
  const def = resolve(type);
  return defaultsFor(def ?? undefined);
}
