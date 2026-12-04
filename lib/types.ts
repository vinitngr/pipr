/** Shared value, port, parameter and graph types. No runtime dependencies. */

export type ValueType =
  | "pdf"
  | "image"
  | "file"
  | "text"
  | "number"
  | "boolean"
  | "json"
  | "any";

export type PortType = ValueType | `${ValueType}[]`;

export type BinaryKind = "pdf" | "image" | "file";

export interface BinaryValue {
  kind: BinaryKind;
  name: string;
  mime: string;
  bytes: Uint8Array;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Loose runtime value. Narrow with the helpers in `lib/engine/values.ts`. */
export type Value =
  | BinaryValue
  | string
  | number
  | boolean
  | null
  | undefined
  | unknown[]
  | { [key: string]: unknown };

export interface PortDef {
  key: string;
  label: string;
  type: PortType;
  optional?: boolean;
  help?: string;
  default?: string;
  /** True when the port was generated from a tool param (`$param`). */
  isParam?: boolean;
  /** Render the run panel input as a multi-line textarea. */
  multiline?: boolean;
  /** Render the run panel input as a masked (password-style) field. */
  mask?: boolean;
}

export type ParamType =
  | "text"
  | "textarea"
  | "number"
  | "password"
  | "select"
  | "checkbox"
  | "color"
  | "slider";

export type ParamValue = string | number | boolean;

export interface ParamDef {
  key: string;
  label: string;
  type: ParamType;
  default: ParamValue;
  options?: string[];
  help?: string;
  /** Secret params are never remembered in local preferences. */
  secret?: boolean;
  min?: number;
  max?: number;
  step?: number;
  /** Visible line count for textarea params. */
  rows?: number;
  /** Optional inspector grouping (e.g. "Passwords", "Style"). */
  group?: string;
}

export interface WorkflowNode {
  id: string;
  type: string;
  x: number;
  y: number;
  params: Record<string, ParamValue>;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface WorkflowVersionSnap {
  version: number;
  createdAt: number;
  name: string;
  graph: WorkflowGraph;
}

export interface ForkRef {
  /** Community workflow id this was forked from. */
  id: string;
  title: string;
  author?: string;
}

export interface StoredWorkflow extends WorkflowGraph {
  id: string;
  name: string;
  desc: string;
  icon: string;
  builtin: boolean;
  version: number;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
  visibility?: "private" | "public";
  /** Server snapshot id once published to the community. */
  publishedId?: string;
  /** Set when this workflow was forked from a community workflow. */
  forkedFrom?: ForkRef;
  /** Long-form markdown shown on the community detail page. */
  docs?: string;
  history: WorkflowVersionSnap[];
}

export interface StoredFile {
  id: string;
  kind: BinaryKind;
  name: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
  createdAt: number;
  source: string;
  starred?: boolean;
}

export interface RunNodeStat {
  nodeId: string;
  state: "pending" | "running" | "done" | "error";
  ms?: number;
  error?: string;
  output?: string;
}

export interface RunRecord {
  id: string;
  at: number;
  title: string;
  toolId?: string;
  workflowId?: string;
  ok: boolean;
  ms: number;
  outputs: string[];
  error?: string;
  nodeStats?: RunNodeStat[];
}

export type SavedKind = "tool" | "workflow";

export interface SavedItem {
  id: string;
  kind: SavedKind;
  refId: string;
  createdAt: number;
}

export type ThemeMode = "light" | "dark" | "system";
export type AccentName =
  | "neutral"
  | "blue"
  | "indigo"
  | "emerald"
  | "violet"
  | "rose"
  | "amber";
export type Locale = "en" | "hi" | "zh";

export interface Preferences {
  theme: ThemeMode;
  accent: AccentName;
  locale: Locale;
  autosaveOutputs: boolean;
  autoSaveDrafts: boolean;
  compactCards: boolean;
  keepHistory: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  accent: "neutral",
  locale: "en",
  autosaveOutputs: true,
  autoSaveDrafts: true,
  compactCards: false,
  keepHistory: true,
};

export interface WorkflowBundle {
  format: "pipr.workflow";
  formatVersion: 1;
  exportedAt: number;
  workflow: StoredWorkflow;
  dependencies: StoredWorkflow[];
}

export interface ToolUiHints {
  pagePicker?: {
    input: string;
    param?: string;
    mode: "include" | "exclude" | "reorder" | "rotate" | "split";
    splitParam?: { mode: string; ranges: string };
  };
  /**
   * Output ports hidden on the specialized tool page. The node keeps every
   * port for workflow creators; the tool shows only the essentials.
   */
  hideOutputs?: string[];
  /**
   * Params hidden on the specialized tool page Options section. The node
   * still exposes them for workflow creators (with their ports).
   */
  hideParams?: string[];
}
