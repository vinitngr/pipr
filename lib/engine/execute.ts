import type { ParamValue, Value, WorkflowGraph } from "@/lib/types";
import { getNodeDefinition } from "@/lib/tools/registry";
import type { NodeStatusEvent } from "@/lib/tools/types";
import { coerceParam, defaultsFor, portsForNode } from "./ports";
import { sleep } from "@/lib/utils/sleep";
import { isListType } from "./values";

export interface ExecuteOptions {
  extInputs?: Record<string, Value>;
  onStatus?: (event: NodeStatusEvent) => void;
  stack?: string[];
  signal?: AbortSignal;
  /**
   * Per-node param overrides from the runner UI. Keys are top-level node ids,
   * or nested paths ("parentId/innerNodeId") for params inside nested
   * workflows — `path` threads the parent prefix through recursion.
   */
  overrides?: Record<string, Record<string, ParamValue>>;
  /** Internal: id path of the parent graph this graph runs inside. */
  path?: string;
}

export interface ExecuteResult {
  outputs: Record<string, Value>;
  results: Record<string, Record<string, Value>>;
  nodeStats: {
    nodeId: string;
    state: "done" | "error";
    ms?: number;
    error?: string;
    output?: string;
  }[];
}

export async function executeGraph(
  graph: WorkflowGraph,
  externalInputs: Record<string, Value> = {},
  options: ExecuteOptions = {}
): Promise<ExecuteResult> {
  const { onStatus = () => {}, stack = [], signal, overrides, path = "" } = options;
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

  const results: Record<string, Record<string, Value>> = {};
  const outputs: Record<string, Value> = {};
  const nodeStats: ExecuteResult["nodeStats"] = [];

  for (const id of order) {
    if (signal?.aborted) throw new Error("Run cancelled");
    const node = byId.get(id)!;
    const def = getNodeDefinition(node.type);
    if (!def) {
      onStatus({
        type: "node-status",
        nodeId: id,
        state: "error",
        error: `Unknown node type ${node.type}`,
      });
      throw new Error(
        `Unknown node "${node.type}"${node.type.startsWith("wf:") ? " (missing workflow)" : ""}`
      );
    }

    const ports = portsForNode(node, def);
    const pathKey = path ? `${path}/${id}` : id;
    const params: Record<string, ParamValue> = {
      ...defaultsFor(def),
      ...(node.params ?? {}),
      ...(overrides?.[pathKey] ?? {}),
    };
    const inputs: Record<string, Value> = {};

    for (const port of ports.inputs) {
      const incoming = edges
        .filter((edge) => edge.to === id && edge.toPort === port.key)
        .sort(
          (a, b) => (byId.get(a.from)?.y ?? 0) - (byId.get(b.from)?.y ?? 0)
        );
      const values = incoming.map(
        (edge) => results[edge.from]?.[edge.fromPort]
      );

      let value: Value;
      if (isListType(port.type)) {
        value = incoming.length
          ? values.flatMap((item) =>
              Array.isArray(item) ? item : item === undefined ? [] : [item]
            )
          : undefined;
      } else {
        value = values[0];
      }

      if (port.isParam) {
        if (incoming.length) {
          const key = port.key.slice(1);
          params[key] = coerceParam(
            value,
            port.type === "number"
              ? "number"
              : port.type === "boolean"
                ? "boolean"
                : "text"
          );
        }
        continue;
      }

      if (value === undefined && !port.optional) {
        const message = `Input "${port.label}" is not connected`;
        onStatus({
          type: "node-status",
          nodeId: id,
          state: "error",
          error: message,
        });
        throw new Error(`${def.name}: ${message}`);
      }
      if (value !== undefined) inputs[port.key] = value;
    }

    onStatus({ type: "node-status", nodeId: id, state: "running" });
    const started = performance.now();
    try {
      let out: Record<string, Value> = {};
      if (def.workflow) {
        const workflowId = def.workflowId ?? "";
        if (workflowId && stack.includes(workflowId)) {
          throw new Error(`Recursive workflow "${def.name}"`);
        }
        const nested = await executeGraph(def.workflow, inputs, {
          onStatus,
          stack: workflowId ? [...stack, workflowId] : stack,
          signal,
          overrides,
          path: pathKey,
        });
        out = nested.outputs;
      } else if (def.run) {
        out = await def.run(inputs, params, {
          extInputs: externalInputs,
          stack,
          nodeId: id,
          signal,
        });
      } else {
        throw new Error("Tool has no runnable implementation");
      }

      const normalized: Record<string, Value> = {};
      for (const [key, value] of Object.entries(out ?? {})) {
        if (value !== undefined) normalized[key] = value;
      }
      results[id] = normalized;
      const ms = Math.round(performance.now() - started);
      onStatus({
        type: "node-status",
        nodeId: id,
        state: "done",
        ms,
        output: normalized,
      });
      nodeStats.push({ nodeId: id, state: "done", ms });
      if (node.type === "io.output") {
        outputs[String(params.name ?? "result")] = normalized.value;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      onStatus({
        type: "node-status",
        nodeId: id,
        state: "error",
        error: message,
      });
      nodeStats.push({ nodeId: id, state: "error", error: message });
      const wrapped = new Error(`${def.name}: ${message}`);
      Object.assign(wrapped, { nodeId: id });
      throw wrapped;
    }
    await sleep(0);
  }

  return { outputs, results, nodeStats };
}
