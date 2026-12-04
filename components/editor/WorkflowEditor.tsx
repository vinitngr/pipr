"use client";

import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  useEdges,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, createContext, useContext } from "react";
import {
  ArrowLeft,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CloudUpload,
  Eraser,
  History,
  LoaderCircle,
  Play,
  Redo2,
  Save,
  Search,
  SlidersHorizontal,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { InputField } from "@/components/runner/InputField";
import { DeleteWorkflowButton } from "@/components/workflows/DeleteWorkflowButton";
import { PublishDialog } from "@/components/community/PublishDialog";
import {
  OutputPanel,
} from "@/components/runner/OutputPanel";
import { SecretsPanel, type RequiredSecret } from "@/components/runner/SecretsPanel";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import { useRuns } from "@/lib/hooks/useRuns";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";
import {
  deriveWorkflowPorts,
  getManifest,
  getNodeDefinition,
} from "@/lib/tools/registry";
import { areTypesCompatible } from "@/lib/engine/compatibility";
import { isListType } from "@/lib/engine/values";
import {
  defaultsFor,
  portsForNode,
  resolvePorts,
} from "@/lib/engine/ports";
import { validateWorkflow } from "@/lib/engine/graph";
import { slugify } from "@/lib/utils/text";
import { uid } from "@/lib/utils/id";
import {
  coerceDefaultValue,
  portTypeLabel,
  valueMatchesPort,
} from "@/lib/utils/ports";
import { executeGraph } from "@/lib/engine/execute";
import type {
  ParamDef,
  ParamValue,
  PortDef,
  StoredWorkflow,
  Value,
  WorkflowGraph,
  WorkflowVersionSnap,
} from "@/lib/types";
import type { NodeDefinition, ToolManifest } from "@/lib/tools/types";
import { portStyle, portDot } from "@/lib/theme/port-colors";
import { Icon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { isBinary } from "@/lib/engine/values";
import { WorkflowPalette } from "./WorkflowPalette";
import { useI18n } from "@/lib/i18n";
import { PiprLogo } from "@/components/layout/PiprLogo";
import { CommandPalette } from "@/components/search/CommandPalette";
import { formatRelative } from "@/lib/utils/format";

type EditorNodeData = {
  manifest: ToolManifest;
  params: Record<string, ParamValue>;
  invalid?: string;
};
type EditorNode = Node<EditorNodeData, string>;
type EditorEdge = Edge<{ valid?: boolean }>;
type GraphSnapshot = { nodes: EditorNode[]; edges: EditorEdge[] };

interface WorkflowEditorProps {
  mode: "create" | "edit";
  initialWorkflow?: StoredWorkflow;
  startTool?: string;
  startType?: "input" | "output";
}

const nodeTypes: NodeTypes = {
  tool: ToolNode,
};

const MAX_HISTORY = 60;
const MAX_VERSIONS = 20;

function buildGraph(graph: WorkflowGraph | StoredWorkflow | undefined): {
  nodes: EditorNode[];
  edges: EditorEdge[];
} {
  const nodes: EditorNode[] = [];
  const edges: EditorEdge[] = [];
  for (const node of graph?.nodes ?? []) {
    const manifest = getManifest(node.type) ?? syntheticManifest(node.type);
    nodes.push({
      id: node.id,
      type: "tool",
      position: { x: node.x, y: node.y },
      data: {
        manifest,
        params: node.params ?? {},
      },
    });
  }
  for (const edge of graph?.edges ?? []) {
    edges.push({
      id: edge.id,
      source: edge.from,
      target: edge.to,
      sourceHandle: edge.fromPort,
      targetHandle: edge.toPort,
      data: { valid: true },
    });
  }
  return { nodes, edges };
}

function syntheticManifest(type: string): ToolManifest {
  return {
    id: type,
    kind: "workflow",
    name: type,
    category: "workflow",
    description: "Unknown node",
    icon: "circle-alert",
    runtime: "shared",
    inputs: [],
    outputs: [],
    params: [],
    load: async () => ({ kind: "workflow", graph: { nodes: [], edges: [] } }),
  };
}

export function WorkflowEditor({
  mode,
  initialWorkflow,
  startTool,
  startType,
}: WorkflowEditorProps) {
  const { t } = useI18n();
  const { save } = useWorkflows();
  const { add: addRun } = useRuns();
  const communityEnabled = useCommunityEnabled();

  const [name, setName] = useState(initialWorkflow?.name ?? "Untitled workflow");
  const [desc] = useState(initialWorkflow?.desc ?? "");
  const [icon] = useState(initialWorkflow?.icon ?? "workflow");
  // The workflow id being edited. Null until a brand-new workflow is first
  // saved; ownsId marks it as user-owned so builtins are never overwritten.
  const [currentId, setCurrentId] = useState<string | null>(
    initialWorkflow?.id ?? null
  );
  const [ownsId, setOwnsId] = useState(
    initialWorkflow ? !initialWorkflow.builtin : false
  );
  const initial = useMemo(() => buildGraph(initialWorkflow), [initialWorkflow]);
  const [nodes, setNodes, onNodesChange] = useNodesState<EditorNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<EditorEdge>(initial.edges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nodeSearchOpen, setNodeSearchOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const flowRef = useRef<ReactFlowInstance<EditorNode, EditorEdge> | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [versions, setVersions] = useState<WorkflowVersionSnap[]>(
    initialWorkflow?.history ?? []
  );

  // ------------------------------------------------------------- publishing
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(
    initialWorkflow?.publishedId ?? null
  );
  const [publishedDocs, setPublishedDocs] = useState<string | undefined>(
    initialWorkflow?.docs
  );

  // ---------------------------------------------------------- test-run panel
  const [rightTab, setRightTab] = useState<"inspector" | "test">("inspector");
  const [testValues, setTestValues] = useState<Record<string, Value>>({});
  const [testOutputs, setTestOutputs] = useState<Record<string, Value> | null>(
    null
  );
  const [testError, setTestError] = useState<string | null>(null);

  // ------------------------------------------------------------ undo / redo
  const historyRef = useRef<{
    past: GraphSnapshot[];
    future: GraphSnapshot[];
    lastTag?: string;
    lastAt?: number;
  }>({ past: [], future: [] });

  const snapshot = (): GraphSnapshot => ({
    nodes: nodes.map((node) => ({ ...node })),
    edges: edges.map((edge) => ({ ...edge })),
  });

  /** Push the current graph onto the undo stack. Tags coalesce rapid edits. */
  const pushHistory = (tag?: string) => {
    const history = historyRef.current;
    const now = Date.now();
    if (
      tag &&
      history.lastTag === tag &&
      history.lastAt &&
      now - history.lastAt < 800
    ) {
      history.lastAt = now;
      return;
    }
    history.past.push(snapshot());
    if (history.past.length > MAX_HISTORY) history.past.shift();
    history.future = [];
    history.lastTag = tag;
    history.lastAt = now;
  };

  const undo = () => {
    const history = historyRef.current;
    const snap = history.past.pop();
    if (!snap) {
      toast.info("Nothing to undo");
      return;
    }
    history.future.push(snapshot());
    if (history.future.length > MAX_HISTORY) history.future.shift();
    history.lastTag = undefined;
    setNodes(snap.nodes);
    setEdges(snap.edges);
  };

  const redo = () => {
    const history = historyRef.current;
    const snap = history.future.pop();
    if (!snap) {
      toast.info("Nothing to redo");
      return;
    }
    history.past.push(snapshot());
    history.lastTag = undefined;
    setNodes(snap.nodes);
    setEdges(snap.edges);
  };

  // ---------------------------------------------------------------- seeding
  useEffect(() => {
    if (!startTool || mode !== "create") return;
    if (nodes.length) return;
    const manifest = getManifest(startTool);
    if (!manifest) return;
    const id = uid(8);
    const defaults = defaultsFor(manifest);
    const ports = portsForNode({ params: defaults }, manifest);

    // A tool IS a workflow: every field the tool takes becomes a Workflow
    // Input wired into the node, and every output the tool page shows becomes
    // a Workflow Output wired out. The graph then matches the run exactly —
    // nothing lives in hidden options.
    const hiddenParams = new Set(manifest.ui?.hideParams ?? []);
    const hiddenOutputs = new Set(manifest.ui?.hideOutputs ?? []);
    const realInputs = ports.inputs.filter((port) => !port.isParam);
    const paramInputs = manifest.params.filter(
      (param) => !hiddenParams.has(param.key) && !manifest.noParamPorts
    );
    const curatedOutputs = resolvePorts(manifest.outputs, defaults).filter(
      (output: PortDef) => !hiddenOutputs.has(output.key)
    );

    const newNodes: EditorNode[] = [];
    const newEdges: EditorEdge[] = [];

    // Left column: one Workflow Input per field, stacked top to bottom.
    const fieldInputs: { key: string; label: string; valueType: string; defaultValue: string; required: boolean; multiline?: boolean; mask?: boolean; target: string }[] = [
      ...realInputs.map((port) => ({
        key: port.key,
        label: port.label,
        valueType: editorValueType(port.type),
        defaultValue: String(port.default ?? (editorValueType(port.type) === "number" ? "0" : "")),
        required: !port.optional,
        target: port.key,
      })),
      ...paramInputs.map((param) => ({
        key: param.key,
        label: param.label,
        valueType:
          param.type === "number" || param.type === "slider"
            ? "number"
            : param.type === "checkbox"
              ? "boolean"
              : "text",
        defaultValue: String(param.default ?? ""),
        required: false,
        multiline: param.type === "textarea" ? true : undefined,
        mask: param.secret === true ? true : undefined,
        target: `$${param.key}`,
      })),
    ];
    const rowGap = 120;
    fieldInputs.forEach((field, index) => {
      const inputId = uid(8);
      newNodes.push({
        id: inputId,
        type: "tool",
        position: { x: 40, y: 40 + index * rowGap },
        data: {
          manifest: getManifest("io.input") ?? syntheticManifest("io.input"),
          params: {
            name: field.key,
            label: field.label,
            valueType: field.valueType,
            default: field.defaultValue,
            required: field.required,
            multiline: field.multiline ?? false,
            maskInput: field.mask ?? false,
          },
        },
      });
      newEdges.push({
        id: uid(6),
        source: inputId,
        target: id,
        sourceHandle: "value",
        targetHandle: field.target,
        data: { valid: true },
      });
    });

    // Center: the tool itself, vertically aligned with the middle of its
    // input column.
    const toolY = 40 + Math.max(0, ((fieldInputs.length - 1) * rowGap) / 2);
    newNodes.push({
      id,
      type: "tool",
      position: { x: 460, y: toolY },
      data: { manifest, params: { ...defaults } },
    });

    // Right column: one Workflow Output per output the tool page shows,
    // centered on the tool node.
    const outGap = 120;
    const outStart = toolY - Math.max(0, ((curatedOutputs.length - 1) * outGap) / 2);
    curatedOutputs.forEach((output, index) => {
      const outputId = uid(8);
      newNodes.push({
        id: outputId,
        type: "tool",
        position: { x: 900, y: outStart + index * outGap },
        data: {
          manifest: getManifest("io.output") ?? syntheticManifest("io.output"),
          params: { name: output.key, label: output.label },
        },
      });
      newEdges.push({
        id: uid(6),
        source: id,
        target: outputId,
        sourceHandle: output.key,
        targetHandle: "value",
        data: { valid: true },
      });
    });

    pushHistory("seed");
    setNodes(newNodes);
    setEdges(newEdges);
    if (startType === "input") setSelectedId(newNodes[0]?.id ?? null);
    else if (startType === "output")
      setSelectedId(newNodes[newNodes.length - 1]?.id ?? null);
    else setSelectedId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startTool, startType, mode, nodes.length]);

  // ------------------------------------------------------------ connections
  const findPorts = (connection: Connection | Edge) => {
    const source = nodes.find((node) => node.id === connection.source);
    const target = nodes.find((node) => node.id === connection.target);
    if (!source || !target) return null;
    const sourcePorts = portsForNode(
      { params: source.data.params },
      source.data.manifest as unknown as NodeDefinition
    ).outputs;
    const targetPorts = portsForNode(
      { params: target.data.params },
      target.data.manifest as unknown as NodeDefinition
    ).inputs;
    const output = sourcePorts.find(
      (port) => port.key === (connection.sourceHandle ?? "")
    );
    const input = targetPorts.find(
      (port) => port.key === (connection.targetHandle ?? "")
    );
    if (!output || !input) return null;
    return { output, input };
  };

  /** Human-readable reason a connection is not allowed (null = allowed). */
  const connectionError = (connection: Connection): string | null => {
    if (!connection.source || !connection.target) return "Incomplete connection";
    if (connection.source === connection.target)
      return "A node can't connect to itself";
    const ports = findPorts(connection);
    if (!ports) return "That port doesn't exist on this node";
    if (!areTypesCompatible(ports.output.type, ports.input.type)) {
      return `${portTypeLabel(ports.output.type)} can't feed ${portTypeLabel(ports.input.type)}`;
    }
    return null;
  };

  const isValidConnection = (connection: Connection | EditorEdge) =>
    connectionError(connection as Connection) === null;

  const onConnect = (connection: Connection) => {
    const problem = connectionError(connection);
    if (problem) {
      toast.error(problem);
      return;
    }
    // List inputs take many wires: each connection APPENDS its values (the
    // engine flattens them at run time). Scalar inputs still take one — a new
    // wire replaces the old one.
    const target = nodes.find((node) => node.id === connection.target);
    const acceptsMany = target
      ? portsForNode(
          { params: target.data.params },
          target.data.manifest as unknown as NodeDefinition
        ).inputs.some(
          (port) =>
            port.key === connection.targetHandle &&
            isListType(port.type)
        )
      : false;
    pushHistory("connect");
    setEdges((current) => [
      ...current.filter((edge) => {
        const sameInput =
          edge.target === connection.target &&
          edge.targetHandle === connection.targetHandle;
        if (!sameInput) return true;
        if (acceptsMany) {
          // Drop only an exact duplicate of this same connection.
          return !(
            edge.source === connection.source &&
            edge.sourceHandle === connection.sourceHandle
          );
        }
        return false;
      }),
      {
        id: uid(6),
        source: connection.source!,
        target: connection.target!,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
        data: { valid: true },
      },
    ]);
  };

  // ------------------------------------------------------------------ nodes
  const addNode = (
    manifest: ToolManifest,
    position?: { x: number; y: number }
  ) => {
    const id = uid(8);
    const x = position?.x ?? 240 + Math.random() * 80;
    const y = position?.y ?? 80 + Math.random() * 80;
    pushHistory("add");
    setNodes((current) => [
      ...current,
      {
        id,
        type: "tool",
        position: { x, y },
        data: {
          manifest,
          params: { ...defaultsFor(manifest) },
        },
      },
    ]);
    setSelectedId(id);
  };

  /** Add a node in the middle of the visible canvas (click / search). */
  const addNodeCentered = (manifest: ToolManifest) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const instance = flowRef.current;
    if (rect && instance) {
      const center = instance.screenToFlowPosition({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      addNode(manifest, { x: center.x - 110, y: center.y - 40 });
      return;
    }
    addNode(manifest);
  };

  /** Drop a palette item where the cursor is. */
  const addNodeAtScreen = (
    manifest: ToolManifest,
    clientX: number,
    clientY: number
  ) => {
    const instance = flowRef.current;
    if (!instance) {
      addNode(manifest);
      return;
    }
    const point = instance.screenToFlowPosition({ x: clientX, y: clientY });
    addNode(manifest, { x: point.x - 110, y: point.y - 30 });
  };

  const deleteSelection = () => {
    const selectedNodes = nodes.filter((node) => node.selected).map((node) => node.id);
    const selectedEdges = edges.filter((edge) => edge.selected).map((edge) => edge.id);
    if (!selectedNodes.length && !selectedEdges.length && selectedId) {
      selectedNodes.push(selectedId);
    }
    if (!selectedNodes.length && !selectedEdges.length) return;
    pushHistory("delete");
    if (selectedNodes.length) {
      setNodes((current) =>
        current.filter((node) => !selectedNodes.includes(node.id))
      );
      setEdges((current) =>
        current.filter(
          (edge) =>
            !selectedNodes.includes(edge.source ?? "") &&
            !selectedNodes.includes(edge.target ?? "")
        )
      );
      if (selectedId && selectedNodes.includes(selectedId)) setSelectedId(null);
    }
    if (selectedEdges.length) {
      setEdges((current) =>
        current.filter((edge) => !selectedEdges.includes(edge.id))
      );
    }
  };

  const duplicateSelection = () => {
    const target = nodes.find((node) => node.selected) ??
      nodes.find((node) => node.id === selectedId);
    if (!target) return;
    const id = uid(8);
    pushHistory("duplicate");
    setNodes((current) => [
      ...current.map((node) => ({ ...node, selected: false })),
      {
        ...target,
        id,
        selected: true,
        position: { x: target.position.x + 32, y: target.position.y + 32 },
        data: { ...target.data, params: { ...target.data.params } },
      },
    ]);
    setSelectedId(id);
  };

  const dragStartRef = useRef<GraphSnapshot | null>(null);
  const onNodeDragStart = () => {
    dragStartRef.current = snapshot();
  };
  const onNodeDragStop = () => {
    if (dragStartRef.current) {
      historyRef.current.past.push(dragStartRef.current);
      if (historyRef.current.past.length > MAX_HISTORY) {
        historyRef.current.past.shift();
      }
      historyRef.current.future = [];
      historyRef.current.lastTag = undefined;
      dragStartRef.current = null;
    }
  };

  // ------------------------------------------------------------------- graph
  const graph = useMemo<WorkflowGraph>(() => {
    return {
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.data.manifest.id,
        x: node.position.x,
        y: node.position.y,
        params: { ...node.data.params },
      })),
      edges: edges
        .filter((edge) => edge.source && edge.target)
        .map((edge) => ({
          id: edge.id,
          from: edge.source,
          fromPort: edge.sourceHandle ?? "value",
          to: edge.target,
          toPort: edge.targetHandle ?? "value",
        })),
    };
  }, [nodes, edges]);

  const issues = useMemo(() => {
    return validateWorkflow(graph, {
      resolve: (type) => getNodeDefinition(type),
    });
  }, [graph]);

  // The test panel mirrors what the run page would ask for, derived live from
  // the in-editor graph (unsaved changes included).
  const testPorts = useMemo(() => {
    const draft: StoredWorkflow = {
      id: currentId ?? "draft",
      name,
      desc,
      icon,
      builtin: initialWorkflow?.builtin ?? false,
      version: initialWorkflow?.version ?? 0,
      createdAt: initialWorkflow?.createdAt ?? 0,
      updatedAt: initialWorkflow?.updatedAt ?? 0,
      history: initialWorkflow?.history ?? [],
      nodes: graph.nodes,
      edges: graph.edges,
    };
    return deriveWorkflowPorts(draft);
  }, [graph, currentId, initialWorkflow, name, desc, icon]);

  const testDefaults = useMemo(() => {
    const out: Record<string, Value> = {};
    for (const port of testPorts.inputs) {
      if (port.default !== undefined && port.default !== "") {
        out[port.key] = coerceDefaultValue(port.type, port.default);
      }
    }
    return out;
  }, [testPorts]);

  const testValue = (key: string): Value =>
    testValues[key] !== undefined ? testValues[key] : testDefaults[key];

  const requiredSecrets = useMemo<RequiredSecret[]>(() => {
    const map = new Map<string, RequiredSecret>();
    for (const node of graph.nodes) {
      if (node.type !== "io.secret") continue;
      const name = String(node.params.name ?? "").trim();
      if (!name || map.has(name)) continue;
      map.set(name, {
        name,
        label: node.params.label ? String(node.params.label) : undefined,
        help: node.params.help ? String(node.params.help) : undefined,
      });
    }
    return [...map.values()];
  }, [graph]);

  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedId) ?? null,
    [nodes, selectedId]
  );

  const updateNodeParam = (nodeId: string, key: string, value: ParamValue) => {
    pushHistory(`param:${nodeId}:${key}`);
    setNodes((current) =>
      current.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                params: { ...node.data.params, [key]: value },
              },
            }
          : node
      )
    );
  };

  const updateNodeParamRef = useRef(updateNodeParam);
  updateNodeParamRef.current = updateNodeParam;

  const nodeActions = useMemo<NodeActions>(
    () => ({
      updateParam: (nodeId, key, value) => updateNodeParamRef.current(nodeId, key, value),
    }),
    []
  );

  const updateSelectedParam = (key: string, value: ParamValue) => {
    if (!selectedNode) return;
    updateNodeParam(selectedNode.id, key, value);
  };

  // -------------------------------------------------------------------- save
  const onSave = async () => {
    if (issues.length) {
      toast.error(
        `Fix ${issues.length} issue${issues.length === 1 ? "" : "s"} first`
      );
      return;
    }
    // New (or a copy of a builtin) gets a fresh user id; subsequent saves
    // update the same workflow instead of forking a new one every time.
    const isNew = !(ownsId && currentId);
    const id = isNew ? `wf-${slugify(name) || uid(6)}` : (currentId as string);
    const nextVersion =
      (isNew ? 0 : (versions.at(-1)?.version ?? initialWorkflow?.version ?? 0)) + 1;
    const history: WorkflowVersionSnap[] = [
      ...versions,
      { version: nextVersion, createdAt: Date.now(), name, graph },
    ].slice(-MAX_VERSIONS);
    const stored: StoredWorkflow = {
      id,
      name,
      desc,
      icon,
      builtin: false,
      version: nextVersion,
      createdAt: isNew ? Date.now() : (initialWorkflow?.createdAt ?? Date.now()),
      updatedAt: Date.now(),
      history,
      nodes: graph.nodes,
      edges: graph.edges,
    };
    await save(stored);
    setCurrentId(id);
    setOwnsId(true);
    setVersions(history);
    toast.success(t("workflows.saved"));
    // Keep the URL in sync so the editor now targets the saved workflow
    // (replaceState updates usePathname without remounting the editor).
    const target = `/workflows/${id}/edit`;
    if (window.location.pathname !== target) {
      window.history.replaceState(null, "", target);
    }
  };

  // ------------------------------------------------------------ publishing
  /** Current editor state as a publishable snapshot (no save required). */
  const publishSnapshot = (): StoredWorkflow => ({
    id: currentId ?? "",
    name,
    desc,
    icon,
    builtin: false,
    version: versions.at(-1)?.version ?? initialWorkflow?.version ?? 1,
    createdAt: initialWorkflow?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
    history: versions,
    nodes: graph.nodes,
    edges: graph.edges,
    forkedFrom: initialWorkflow?.forkedFrom,
    publishedId: publishedId ?? undefined,
    docs: publishedDocs ?? initialWorkflow?.docs,
  });

  const onPublishClick = async () => {
    // Publishing snapshots the graph; ensure a user-owned local copy exists
    // so the published marker can be attached to it.
    if (!(currentId && ownsId)) await onSave();
    setPublishOpen(true);
  };

  const onPublished = async (serverId: string, visibility: "public" | "private", docs: string) => {
    setPublishedId(serverId);
    // Remember docs so the next "Update" opens with the same markdown.
    setPublishedDocs(docs || undefined);
    if (currentId && ownsId) {
      await save({
        ...publishSnapshot(),
        publishedId: serverId,
        publishedAt: Date.now(),
        visibility,
        docs: docs || undefined,
      });
    }
  };

  const restoreVersion = (snap: WorkflowVersionSnap) => {
    const restored = buildGraph(snap.graph);
    pushHistory("restore");
    setNodes(restored.nodes);
    setEdges(restored.edges);
    toast.success(`Restored version ${snap.version}`);
  };

  // ----------------------------------------------------------------- run
  const runEditor = async () => {
    if (issues.length) {
      toast.error(issues[0]);
      return;
    }
    setRightTab("test");
    setStatus(null);
    setTestError(null);

    for (const port of testPorts.inputs) {
      if (port.optional) continue;
      if (!valueMatchesPort(testValue(port.key), port)) {
        const message = `Add a value for "${port.label}"`;
        setTestError(message);
        toast.error(message);
        return;
      }
    }

    const inputs: Record<string, Value> = {};
    for (const port of testPorts.inputs) {
      const value = testValue(port.key);
      if (value !== undefined && value !== "") inputs[port.key] = value;
    }

    setRunning(true);
    setTestOutputs(null);
    const started = performance.now();
    try {
      const id = initialWorkflow?.id ?? `wf-${slugify(name) || uid(6)}`;
      const result = await executeGraph(graph, inputs, { stack: [id] });
      const ms = Math.round(performance.now() - started);
      setTestOutputs(result.outputs);
      setStatus({ ok: true, message: `Ran in ${ms} ms` });
      await addRun({
        id: uid(12),
        at: Date.now(),
        title: `${name} (editor)`,
        workflowId: id,
        ok: true,
        ms,
        outputs: Object.entries(result.outputs).map(([k, v]) =>
          isBinary(v) ? v.name : `${k}: ${JSON.stringify(v)?.slice(0, 60) ?? ""}`
        ),
        nodeStats: result.nodeStats,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus({ ok: false, message });
      setTestError(message);
    } finally {
      setRunning(false);
    }
  };

  // ------------------------------------------------------------- shortcuts
  const keyRef = useRef<(event: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    keyRef.current = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = !!target?.closest(
        "input, textarea, select, [contenteditable='true']"
      );
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        void onSave();
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (mod && key === "k") {
        event.preventDefault();
        setNodeSearchOpen(true);
        return;
      }
      if (inField) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if (event.key === "Escape") {
        setSelectedId(null);
      }
    };
  });

  useEffect(() => {
    const handler = (event: KeyboardEvent) => keyRef.current(event);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex min-h-0 w-full flex-1 overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-border bg-card/30 md:flex md:flex-col">
        <WorkflowPalette onPick={(manifest) => addNodeCentered(manifest)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <Link
            href="/"
            aria-label="Pipr home"
            title="Pipr home"
            className="flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-accent/60"
          >
            <PiprLogo className="size-6" />
          </Link>
          <Link
            href="/workflows"
            aria-label={t("workflows.title")}
            title={t("workflows.title")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-8 w-56 text-sm font-medium"
          />
          <span className="font-mono text-[11px] text-muted-foreground">
            {currentId ?? "new workflow"}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => setNodeSearchOpen(true)}
            >
              <Search className="size-3.5" />
              <span className="hidden sm:inline">{t("editor.searchNodes")}</span>
              <kbd className="hidden rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground md:inline-block">
                ⌘K
              </kbd>
            </Button>
            {issues.length ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-destructive">
                <CircleAlert className="size-3" />
                {issues.length} issue{issues.length === 1 ? "" : "s"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-success">
                <CircleCheck className="size-3" />
                Valid
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Undo"
              onClick={undo}
            >
              <Undo2 />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Redo"
              onClick={redo}
            >
              <Redo2 />
            </Button>
            <Popover>
              <PopoverTrigger
                className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label="Version history"
              >
                <History />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Versions
                </div>
                {versions.length ? (
                  <ul className="space-y-1">
                    {[...versions].reverse().map((snap) => (
                      <li
                        key={snap.version}
                        className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-accent/60"
                      >
                        <span className="font-mono">v{snap.version}</span>
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                          {formatRelative(snap.createdAt)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => restoreVersion(snap)}
                        >
                          Restore
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Save to create a restorable version.
                  </p>
                )}
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={runEditor}
              disabled={running || !!issues.length}
            >
              {running ? <LoaderCircle className="animate-spin" /> : <Play />}
              Run
            </Button>
            <Button type="button" size="sm" onClick={onSave}>
              <Save />
              Save
            </Button>
            {communityEnabled && (ownsId || mode === "create") ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void onPublishClick()}
              >
                <CloudUpload />
                {publishedId ? "Update" : "Publish"}
              </Button>
            ) : null}
            {currentId && ownsId ? (
              <DeleteWorkflowButton
                workflowId={currentId}
                workflowName={name}
              />
            ) : null}
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_360px]">
          <div
            className="relative min-h-0"
            ref={canvasRef}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("application/pipr-node")) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(event) => {
              const id = event.dataTransfer.getData("application/pipr-node");
              if (!id) return;
              event.preventDefault();
              const manifest = getManifest(id);
              if (manifest) {
                addNodeAtScreen(manifest, event.clientX, event.clientY);
              }
            }}
          >
            <NodeActionsContext.Provider value={nodeActions}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onInit={(instance) => {
                flowRef.current = instance;
              }}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => {
                setSelectedId(node.id);
                setRightTab("inspector");
              }}
              onPaneClick={() => setSelectedId(null)}
              onNodeDragStart={onNodeDragStart}
              onNodeDragStop={onNodeDragStop}
              isValidConnection={isValidConnection}
              deleteKeyCode={null}
              fitView
              proOptions={{ hideAttribution: true }}
              defaultEdgeOptions={{
                type: "smoothstep",
                style: { strokeWidth: 1.4, stroke: "var(--muted-foreground)" },
              }}
            >              <Background gap={24} size={1} />
              <Controls showInteractive={false} />
            </ReactFlow>
            </NodeActionsContext.Provider>
            {status ? (
              <div
                className={cn(
                  "absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md border px-3 py-1.5 text-xs shadow-sm",
                  status.ok
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-destructive/30 bg-destructive/10 text-destructive"
                )}
              >
                {status.message}
              </div>
            ) : null}
            <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-[10px] leading-4 text-muted-foreground/70">
              ⌘Z undo · ⇧⌘Z redo · ⌘S save · ⌘D duplicate · Del delete
            </div>
          </div>

          <aside className="hidden min-h-0 flex-col border-l border-border bg-card/30 lg:flex">
            <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-1.5">
              <button
                type="button"
                onClick={() => setRightTab("inspector")}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium uppercase tracking-wide transition-colors",
                  rightTab === "inspector"
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <SlidersHorizontal className="size-3" />
                Inspector
              </button>
              <button
                type="button"
                onClick={() => setRightTab("test")}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium uppercase tracking-wide transition-colors",
                  rightTab === "test"
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Play className="size-3" />
                Test run
                {testPorts.inputs.length ? (
                  <span className="rounded-sm bg-muted px-1 font-mono text-[10px]">
                    {testPorts.inputs.length}
                  </span>
                ) : null}
              </button>
            </div>

            {rightTab === "inspector" ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {selectedNode ? (
                  <NodeInspector
                    node={selectedNode}
                    onUpdateParam={updateSelectedParam}
                    onRemove={() => deleteSelection()}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Select a node to edit its options.
                  </p>
                )}
              </div>
            ) : (
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
                <SecretsPanel secrets={requiredSecrets} />

                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Test inputs
                    </h3>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {testPorts.inputs.length}
                    </span>
                  </div>
                  {testPorts.inputs.length ? (
                    <div className="space-y-3">
                      {testPorts.inputs.map((port) => (
                        <InputField
                          key={port.key}
                          port={port}
                          value={testValue(port.key)}
                          onChange={(value) =>
                            setTestValues((prev) => ({
                              ...prev,
                              [port.key]: value,
                            }))
                          }
                          disabled={running}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      This workflow has no inputs — just run it.
                    </p>
                  )}
                </section>

                {testError ? (
                  <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    {testError}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="run"
                    size="sm"
                    onClick={runEditor}
                    disabled={running}
                  >
                    {running ? (
                      <LoaderCircle className="animate-spin" />
                    ) : (
                      <Play />
                    )}
                    {running ? "Running…" : "Run with these"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTestValues({});
                      setTestOutputs(null);
                      setTestError(null);
                    }}
                    disabled={running}
                  >
                    <Eraser />
                    Clear
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTestValues({ ...testDefaults });
                      setTestError(null);
                    }}
                    disabled={running || !Object.keys(testDefaults).length}
                  >
                    <Wand2 />
                    Defaults
                  </Button>
                </div>

                {testOutputs ? (
                  <section>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        Result
                      </h3>
                      {status ? (
                        <span
                          className={cn(
                            "font-mono text-[11px]",
                            status.ok ? "text-success" : "text-destructive"
                          )}
                        >
                          {status.message}
                        </span>
                      ) : null}
                    </div>
                    <OutputPanel
                      outputs={testOutputs}
                      source={`editor:${initialWorkflow?.id ?? "draft"}`}
                    />
                  </section>
                ) : null}
              </div>
            )}
          </aside>
        </div>
      </div>

      {communityEnabled ? (
        <PublishDialog
          open={publishOpen}
          onOpenChange={setPublishOpen}
          workflow={publishSnapshot()}
          initialServerId={publishedId}
          onPublished={onPublished}
        />
      ) : null}

      <CommandPalette
        mode="node"
        open={nodeSearchOpen}
        onOpenChange={setNodeSearchOpen}
        onPick={(manifest) => addNodeCentered(manifest)}
      />
    </div>
  );
}

/** Map an internal port type to an io.input valueType option. */
function editorValueType(type: string): string {
  if (type.endsWith("[]")) {
    const base = type.slice(0, -2);
    return ["pdf", "image", "file"].includes(base) ? `${base}[]` : "text";
  }
  if (type === "any") return "text";
  if (["pdf", "image", "file", "text", "number", "boolean", "json"].includes(type)) {
    return type;
  }
  return "text";
}

function NodeInspector({
  node,
  onUpdateParam,
  onRemove,
}: {
  node: EditorNode;
  onUpdateParam: (key: string, value: ParamValue) => void;
  onRemove: () => void;
}) {
  const manifest = node.data.manifest;
  const groups = useMemo(() => {
    const map = new Map<string, ParamDef[]>();
    for (const param of manifest.params) {
      const group = param.group ?? "Options";
      const list = map.get(group) ?? [];
      list.push(param);
      map.set(group, list);
    }
    return [...map.entries()];
  }, [manifest.params]);

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
          <Icon name={manifest.icon} className="size-3.5" />
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{manifest.name}</div>
          <div className="truncate font-mono text-[11px] text-muted-foreground">
            {manifest.id}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground"
          onClick={onRemove}
          aria-label="Remove node"
        >
          <X />
        </Button>
      </header>
      {groups.length ? (
        <div className="space-y-4">
          {groups.map(([group, params]) => (
            <ParamGroup
              key={group}
              title={group}
              params={params}
              node={node}
              onUpdateParam={onUpdateParam}
            />
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No options.</p>
      )}
    </div>
  );
}

function ParamGroup({
  title,
  params,
  node,
  onUpdateParam,
}: {
  title: string;
  params: ParamDef[];
  node: EditorNode;
  onUpdateParam: (key: string, value: ParamValue) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronDown
          className={cn("size-3 transition-transform", !open && "-rotate-90")}
        />
        <span className="flex-1">{title}</span>
        <span className="font-mono text-[10px] normal-case tracking-normal">
          {params.length}
        </span>
      </button>
      {open ? (
        <div className="space-y-3">
          {params.map((param) => (
            <ParamEditor
              key={param.key}
              param={param}
              value={node.data.params[param.key]}
              onChange={(value) => onUpdateParam(param.key, value)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ParamEditor({
  param,
  value,
  onChange,
}: {
  param: ParamDef;
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
}) {
  const help = param.help ? (
    <p className="text-[11px] leading-4 text-muted-foreground">{param.help}</p>
  ) : null;

  if (param.secret) {
    return (
      <div className="space-y-1">
        <label className="flex items-center gap-1 text-xs font-medium">
          {param.label}
          <span className="rounded-sm border border-border px-1 font-mono text-[9px] font-normal text-muted-foreground">
            secret
          </span>
        </label>
        <Input
          type="password"
          autoComplete="off"
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 font-mono text-sm"
        />
        {help}
      </div>
    );
  }
  if (param.type === "textarea") {
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium">{param.label}</label>
        <Textarea
          rows={param.rows ?? 4}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          className="font-mono text-xs"
        />
        {help}
      </div>
    );
  }
  if (param.type === "select") {
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium">{param.label}</label>
        <select
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {(param.options ?? []).map((option: string) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {help}
      </div>
    );
  }
  if (param.type === "number" || param.type === "slider") {
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium">{param.label}</label>
        <Input
          type="number"
          value={String(value ?? "")}
          onChange={(event) =>
            onChange(event.target.value === "" ? "" : Number(event.target.value))
          }
          className="h-8 font-mono text-sm"
        />
        {help}
      </div>
    );
  }
  if (param.type === "checkbox") {
    return (
      <label className="flex items-center justify-between rounded-md border border-border bg-background px-2 py-1.5 text-sm">
        <span>{param.label}</span>
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 accent-primary"
        />
      </label>
    );
  }
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium">{param.label}</label>
      <Input
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 text-sm"
      />
      {help}
    </div>
  );
}

interface NodeActions {
  updateParam: (nodeId: string, key: string, value: ParamValue) => void;
}

const NodeActionsContext = createContext<NodeActions | null>(null);

function ToolNode({ id, data, selected }: NodeProps<EditorNode>) {
  const manifest = data.manifest;
  const actions = useContext(NodeActionsContext);
  const { inputs, outputs } = portsForNode(
    { params: data.params },
    manifest as unknown as NodeDefinition
  );
  const edges = useEdges();
  const wiredInputs = useMemo(() => {
    const set = new Set<string>();
    for (const edge of edges) {
      if (edge.target === id && edge.targetHandle) set.add(edge.targetHandle);
    }
    return set;
  }, [edges, id]);
  const hasAnyEdge = useMemo(
    () => edges.some((edge) => edge.source === id || edge.target === id),
    [edges, id]
  );
  // io.input / io.output carry configuration rows (name, label, type…) that
  // are not ports — collapse them behind the header chevron so nodes stay
  // small on the canvas.
  const isConfigNode = manifest.noParamPorts === true && manifest.params.length > 0;
  const [configOpen, setConfigOpen] = useState(false);

  return (
    <div
      className={cn(
        "min-w-52 rounded-lg border bg-card text-card-foreground shadow-sm transition-colors",
        data.invalid
          ? "border-destructive/40"
          : selected
            ? "border-primary ring-2 ring-primary/25"
            : "border-border",
        !hasAnyEdge && "opacity-90"
      )}
    >
      <header className="flex items-center gap-2 border-b border-border bg-muted/30 px-2 py-1.5">
        <Icon name={manifest.icon} className="size-3.5 text-muted-foreground" />
        <span className="truncate text-xs font-medium">{manifest.name}</span>
        <span className="ml-auto flex items-center gap-1">
          {isConfigNode ? (
            <button
              type="button"
              onClick={() => setConfigOpen((prev) => !prev)}
              className="nodrag rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Settings"
              aria-expanded={configOpen}
              title="Settings — show/hide this node's details"
            >
              <ChevronDown
                className={cn("size-3 transition-transform", !configOpen && "-rotate-90")}
              />
            </button>
          ) : null}
          {!hasAnyEdge ? (
            <span
              className="rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400"
              title="This node has no wires — it doesn't feed into the workflow and nothing feeds into it."
            >
              not connected
            </span>
          ) : null}
        </span>
      </header>

      {/* Real input/output ports */}
      <div className="flex gap-2 p-2 pb-1.5">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          {inputs
            .filter((port) => !port.isParam)
            .map((port) => (
              <PortRow
                key={port.key}
                port={port}
                side="input"
                wired={wiredInputs.has(port.key)}
              />
            ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
          {outputs.map((port) => (
            <PortRow key={port.key} port={port} side="output" />
          ))}
        </div>
      </div>

      {/* The node's own parameters — visible and editable inline. Each is a
          real input port (connectable). Wired ones show a "wired" chip instead
          of the field; io.* config rows (name/label/type) are not ports and
          collapse behind the header chevron to keep nodes small. */}
      {manifest.params.length ? (
        <div
          className={cn(
            "flex flex-col gap-1 border-t border-border px-2 py-1.5",
            isConfigNode && !configOpen && "hidden"
          )}
        >
          {manifest.params.map((param) => (
            <ParamRow
              key={param.key}
              param={param}
              value={data.params[param.key] ?? param.default}
              wired={manifest.noParamPorts ? null : wiredInputs.has(`$${param.key}`)}
              onChange={(value) => actions?.updateParam(id, param.key, value)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ParamRow({
  param,
  value,
  wired,
  onChange,
}: {
  param: ParamDef;
  value: ParamValue | undefined;
  /** true/false = real connectable port; null = config row (no port). */
  wired: boolean | null;
  onChange: (value: ParamValue) => void;
}) {
  const stacked = !wired && param.type === "textarea";
  const handle = wired === null ? null : (
    <Handle
      type="target"
      position={Position.Left}
      id={`$${param.key}`}
      title={
        wired
          ? `${param.label} is wired — the connected value overrides the typed one`
          : `Optional — the value typed here is used as-is. Wire this dot to feed ${param.label} dynamically.`
      }
      className={cn(
        "!size-2.5 !rounded-full !border",
        wired
          ? "!border-primary !bg-primary ring-2 ring-primary/30"
          : "!border-border border-dashed bg-background"
      )}
    />
  );
  const label = (
    <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-foreground/70">
      {param.label}
      {param.secret ? (
        <span className="ml-1 rounded-sm border border-border px-0.5 font-mono text-[8px] font-normal text-muted-foreground">
          secret
        </span>
      ) : null}
    </span>
  );

  if (stacked) {
    return (
      <div
        className="relative rounded border border-dashed border-border bg-background px-1.5 py-0.5"
        title={
          wired === null
            ? undefined
            : "Constant — this text is used as-is until you wire the dot"
        }
      >
        <div className="relative flex items-center gap-1">
          {handle}
          {label}
        </div>
        <div className="px-4 pb-0.5 pt-1">
          <div className="[&_textarea]:min-h-32">
            <ParamInlineField param={param} value={value} onChange={onChange} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex items-center gap-1 rounded border border-dashed border-border bg-background px-1.5 py-0.5",
        wired && "opacity-80"
      )}
      title={
        wired
          ? undefined
          : wired === null
            ? undefined
            : "Constant — this value is used as-is until you wire the dot"
      }
    >
      {handle}
      {label}
      {wired ? (
        <span className="shrink-0 font-mono text-[9px] leading-none text-muted-foreground">
          wired
        </span>
      ) : (
        <div className={cn("shrink-0", param.type === "checkbox" ? "ml-1" : "w-24")}>
          <ParamInlineField param={param} value={value} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

function ParamInlineField({
  param,
  value,
  onChange,
}: {
  param: ParamDef;
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
}) {
  const compact =
    "h-6 w-full rounded border border-input bg-background px-1.5 text-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring/40 nodrag nowheel";
  if (param.type === "textarea") {
    return (
      <Textarea
        rows={Math.min(4, param.rows ?? 2)}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        className="w-full resize-none rounded border border-input bg-background px-1.5 py-1 font-mono text-[10px] leading-3.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/40 nodrag nowheel"
      />
    );
  }
  if (param.type === "select") {
    return (
      <select
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className={cn(compact, "cursor-pointer")}
      >
        {(param.options ?? []).map((option: string) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  if (param.type === "number" || param.type === "slider") {
    return (
      <Input
        type="number"
        value={String(value ?? "")}
        onChange={(event) =>
          onChange(event.target.value === "" ? "" : Number(event.target.value))
        }
        className={cn(compact, "font-mono")}
      />
    );
  }
  if (param.type === "checkbox") {
    return (
      <input
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked)}
        className="size-3.5 accent-primary nodrag"
        aria-label={param.label}
      />
    );
  }
  return (
    <Input
      type={param.secret ? "password" : "text"}
      autoComplete="off"
      value={String(value ?? "")}
      onChange={(event) => onChange(event.target.value)}
      className={cn(compact, param.secret && "font-mono")}
    />
  );
}

function PortRow({
  port,
  side,
  wired,
}: {
  port: PortDef;
  side: "input" | "output";
  wired?: boolean;
}) {
  const isParam = port.isParam === true;
  const input = side === "input";
  return (
    <div
      className={cn(
        "relative flex items-center gap-1 rounded border bg-background px-1.5 py-0.5 text-[10px] leading-4",
        portStyle(port.type),
        isParam && "border-dashed opacity-80"
      )}
    >
      <Handle
        type={input ? "target" : "source"}
        position={input ? Position.Left : Position.Right}
        id={port.key}
        className={cn(
          "!size-3 !rounded-full !border-2 transition-shadow",
          wired
            ? "!border-primary !bg-primary ring-2 ring-primary/30 shadow-sm"
            : cn(
                "!border-background ring-1 ring-border/60 shadow-[0_0_0_2px_hsl(var(--background))]",
                portDot(port.type)
              )
        )}
      />
      <span
        className={cn(
          "font-sans font-medium text-foreground/80",
          isParam && "text-foreground/60"
        )}
      >
        {port.label}
      </span>
      <span className="opacity-80">{portTypeLabel(port.type)}</span>
    </div>
  );
}
