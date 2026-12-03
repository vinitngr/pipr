import type {
  ParamDef,
  ParamValue,
  PortDef,
  ToolUiHints,
  Value,
  WorkflowGraph,
} from "@/lib/types";

export type ToolCategory =
  | "pdf"
  | "generators"
  | "text"
  | "math"
  | "security"
  | "files"
  | "io"
  | "constants"
  | "workflow";

export type PortResolver = (
  params: Record<string, ParamValue>
) => PortDef[];

export interface ToolContext {
  extInputs?: Record<string, Value>;
  stack?: string[];
  nodeId?: string;
  signal?: AbortSignal;
}

export type RunFn = (
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  context: ToolContext
) => Promise<Record<string, Value>> | Record<string, Value>;

export type ToolRunner =
  | { kind: "core"; run: RunFn }
  | { kind: "workflow"; graph: WorkflowGraph };

export interface ToolManifest {
  id: string;
  kind: "core" | "workflow";
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  keywords?: string[];
  runtime: "browser" | "shared";
  /** Hidden from the tools catalogue but available in the editor. */
  hidden?: boolean;
  inputs: PortDef[] | PortResolver;
  outputs: PortDef[] | PortResolver;
  params: ParamDef[];
  noParamPorts?: boolean;
  ui?: ToolUiHints;
  load: () => Promise<ToolRunner>;
}

/** Normalised definition consumed by the engine and the editor. */
export interface NodeDefinition {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  inputs: PortDef[] | PortResolver;
  outputs: PortDef[] | PortResolver;
  params: ParamDef[];
  noParamPorts?: boolean;
  run?: RunFn;
  workflow?: WorkflowGraph;
  workflowId?: string;
}

export interface NodeStatusEvent {
  type: "node-status";
  nodeId: string;
  state: "pending" | "running" | "done" | "error";
  ms?: number;
  error?: string;
  output?: Record<string, Value>;
}

export interface RunRequest {
  toolId?: string;
  workflowId?: string;
  inputs: Record<string, Value>;
  params: Record<string, ParamValue>;
  /**
   * Per-node param overrides from the runner UI. Keys are node ids, or
   * nested paths ("parentId/innerNodeId") for params inside nested workflows.
   */
  nodeOverrides?: Record<string, Record<string, ParamValue>>;
}

export interface RunResult {
  outputs: Record<string, Value>;
  ms: number;
  nodeStats: {
    nodeId: string;
    state: "done" | "error";
    ms?: number;
    error?: string;
    output?: string;
  }[];
}

export type ExecutionListener = (event: NodeStatusEvent) => void;

export interface ExecutionDriver {
  runTool(request: RunRequest, onEvent?: ExecutionListener): Promise<RunResult>;
  runWorkflow(
    request: RunRequest,
    onEvent?: ExecutionListener
  ): Promise<RunResult>;
}
