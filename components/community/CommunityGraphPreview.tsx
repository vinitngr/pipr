"use client";

import { useMemo } from "react";
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { getManifest } from "@/lib/tools/registry";
import { Icon } from "@/lib/icons";
import type { CommunityGraph } from "@/lib/server/validate";

/** Friendly label for a port type (never raw ids like "pdf[]"). */
export function typeLabel(type: string): string {
  if (type.endsWith("[]")) return `${typeLabel(type.slice(0, -2))} list`;
  const map: Record<string, string> = {
    pdf: "PDF",
    text: "Text",
    json: "JSON",
    number: "Number",
    boolean: "On/off",
    image: "Image",
    file: "File",
    any: "Any",
  };
  return map[type] ?? type;
}

type PreviewNodeData = { label: string; icon: string; sublabel: string };

function PreviewNode({ data }: NodeProps) {
  const d = data as unknown as PreviewNodeData;
  return (
    <div className="w-52 rounded-lg border border-border bg-card px-2.5 py-2 shadow-sm">
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2 !border-2 !bg-primary !opacity-90"
        isConnectable={false}
      />
      <div className="flex items-center gap-1.5">
        <Icon name={d.icon} className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate text-[11px] font-medium leading-4">{d.label}</span>
      </div>
      {d.sublabel ? (
        <p className="mt-0.5 truncate text-[10px] leading-3 text-muted-foreground">
          {d.sublabel}
        </p>
      ) : null}
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2 !border-2 !bg-primary !opacity-90"
        isConnectable={false}
      />
    </div>
  );
}

const NODE_TYPES = { preview: PreviewNode };

/**
 * Read-only render of a published workflow's graph. Pan to explore,
 * nothing is editable — positions come straight from the stored snapshot.
 */
export function CommunityGraphPreview({ graph }: { graph: CommunityGraph }) {
  const nodes = useMemo<Node[]>(
    () =>
      graph.nodes.map((node) => {
        const manifest = getManifest(node.type);
        const params = Object.keys(node.params ?? {});
        return {
          id: node.id,
          type: "preview",
          position: { x: node.x, y: node.y },
          style: { width: 208 },
          data: {
            label: manifest?.name ?? node.type,
            icon: manifest?.icon ?? "workflow",
            sublabel: params.length ? `${params.length} field${params.length === 1 ? "" : "s"}` : "",
          } as unknown as Record<string, unknown>,
        };
      }),
    [graph]
  );

  const edges = useMemo<Edge[]>(
    () =>
      graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
        type: "smoothstep",
        style: { stroke: "hsl(var(--primary) / 0.45)", strokeWidth: 1.5 },
      })),
    [graph]
  );

  return (
    <div className="dot-grid h-[420px] w-full overflow-hidden rounded-xl border border-border bg-card/40">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.18, maxZoom: 1 }}
        maxZoom={1.2}
        minZoom={0.2}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        panOnScroll={false}
        preventScrolling={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
    </div>
  );
}
