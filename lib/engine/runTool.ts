import type { ParamValue, Value } from "@/lib/types";
import {
  getManifest,
  getRunner,
} from "@/lib/tools/registry";
import type {
  ExecutionListener,
  NodeStatusEvent,
  RunRequest,
  RunResult,
} from "@/lib/tools/types";
import { executeGraph } from "./execute";

function collectStats(events: NodeStatusEvent[]): RunResult["nodeStats"] {
  return events
    .filter((event) => event.state === "done" || event.state === "error")
    .map((event) => ({
      nodeId: event.nodeId,
      state: event.state as "done" | "error",
      ms: event.ms,
      error: event.error,
      output:
        event.output === undefined
          ? undefined
          : Object.entries(event.output)
              .map(([key, value]) => `${key}: ${summarize(value)}`)
              .join(" · "),
    }));
}

function summarize(value: Value): string {
  if (value === undefined || value === null) return "—";
  if (Array.isArray(value)) return `${value.length} items`;
  if (typeof value === "object" && "bytes" in (value as object)) {
    return `${(value as { name: string }).name}`;
  }
  return String(value).slice(0, 80);
}

export async function runToolById(
  toolId: string,
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  listener?: ExecutionListener,
  nodeOverrides?: RunRequest["nodeOverrides"]
): Promise<RunResult> {
  const manifest = getManifest(toolId);
  if (!manifest) throw new Error(`Unknown tool "${toolId}"`);
  const runner = await getRunner(toolId);
  const started = performance.now();
  const events: NodeStatusEvent[] = [];
  const onStatus = (event: NodeStatusEvent) => {
    events.push(event);
    listener?.(event);
  };

  if (runner.kind === "workflow") {
    const workflowId = toolId.startsWith("wf:") ? toolId.slice(3) : toolId;
    const result = await executeGraph(runner.graph, inputs, {
      onStatus,
      stack: workflowId ? [workflowId] : [],
      overrides: nodeOverrides,
    });
    return {
      outputs: result.outputs,
      ms: Math.round(performance.now() - started),
      nodeStats: result.nodeStats,
    };
  }

  const outputs = await runner.run(inputs, params, { stack: [] });
  const normalized: Record<string, Value> = {};
  for (const [key, value] of Object.entries(outputs ?? {})) {
    if (value !== undefined) normalized[key] = value;
  }
  return {
    outputs: normalized,
    ms: Math.round(performance.now() - started),
    nodeStats: collectStats(events),
  };
}

export type { RunRequest };
