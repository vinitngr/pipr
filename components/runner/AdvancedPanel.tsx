"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from "lucide-react";
import type { ParamDef, ParamValue, StoredWorkflow } from "@/lib/types";
import { getManifest, getNodeDefinition } from "@/lib/tools/registry";
import { ParamField } from "@/components/runner/ParamField";
import { Icon } from "@/lib/icons";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface Field {
  def: ParamDef;
  value: ParamValue;
}

interface Group {
  title: string;
  fields: Field[];
}

interface NodeGroup {
  nodeId: string;
  manifestId: string;
  manifestName: string;
  icon: string;
  fields: Field[];
  groups: Group[];
}

function buildNodeGroups(
  workflow: Pick<StoredWorkflow, "nodes" | "edges">,
  nodeOverrides: Record<string, Record<string, ParamValue>>,
  path = ""
): NodeGroup[] {
  const out: NodeGroup[] = [];
  const sorted = [...workflow.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const node of sorted) {
    if (
      node.type === "io.input" ||
      node.type === "io.output" ||
      node.type === "io.secret" ||
      node.type === "const.text" ||
      node.type === "const.number" ||
      node.type === "const.boolean"
    ) {
      continue;
    }
    // Nested workflows expose their inner tool params (recursively); their
    // own manifests carry no params, so without this the panel would be empty.
    if (node.type.startsWith("wf:")) {
      const def = getNodeDefinition(node.type);
      if (def?.workflow) {
        const id = path ? `${path}/${node.id}` : node.id;
        out.push(...buildNodeGroups(def.workflow, nodeOverrides, id));
      }
      continue;
    }
    const manifest = getManifest(node.type);
    if (!manifest) continue;
    const id = path ? `${path}/${node.id}` : node.id;
    const wiredKeys = new Set<string>();
    for (const edge of workflow.edges) {
      if (edge.to === node.id && edge.toPort.startsWith("$")) {
        wiredKeys.add(edge.toPort.slice(1));
      }
    }
    const declared = new Set(manifest.params.map((p) => p.key));
    const fields: Field[] = [];
    for (const def of manifest.params) {
      if (wiredKeys.has(def.key)) continue;
      const override = nodeOverrides[id]?.[def.key];
      fields.push({ def, value: override ?? node.params[def.key] ?? def.default });
    }
    for (const [key, raw] of Object.entries(node.params)) {
      if (declared.has(key) || wiredKeys.has(key)) continue;
      fields.push({
        def: { key, label: key, type: "text", default: "" },
        value: nodeOverrides[id]?.[key] ?? raw,
      });
    }
    if (!fields.length) continue;

    const groupMap = new Map<string, Field[]>();
    for (const field of fields) {
      const title = field.def.group ?? "Options";
      const list = groupMap.get(title) ?? [];
      list.push(field);
      groupMap.set(title, list);
    }
    const groups: Group[] = [...groupMap.entries()].map(([title, list]) => ({
      title,
      fields: list,
    }));

    out.push({
      nodeId: id,
      manifestId: manifest.id,
      manifestName: manifest.name,
      icon: manifest.icon,
      fields,
      groups,
    });
  }
  return out;
}

export function AdvancedPanel({
  workflow,
  nodeOverrides,
  onChange,
  disabled,
}: {
  workflow: StoredWorkflow;
  nodeOverrides: Record<string, Record<string, ParamValue>>;
  onChange: (nodeId: string, key: string, value: ParamValue) => void;
  disabled?: boolean;
}) {
  const groups = useMemo(() => buildNodeGroups(workflow, nodeOverrides), [
    workflow,
    nodeOverrides,
  ]);
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [openNodes, setOpenNodes] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(groups.map((g) => [g.nodeId, true]))
  );

  if (!groups.length) return null;

  return (
    <section className="overflow-hidden rounded-lg bg-muted/40">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-muted/70"
        aria-expanded={open}
      >
        <SlidersHorizontal className="size-3.5 text-muted-foreground" />
        <span className="text-[12px] font-semibold">{t("runner.advancedParams")}</span>
        <span className="ml-auto font-mono text-[10px] text-muted-foreground">
          {groups.length} {t(groups.length === 1 ? "runner.node" : "common.nodes")}
        </span>
        {open ? (
          <ChevronUp className="size-3.5 text-muted-foreground" />
        ) : (
          <ChevronDown className="size-3.5 text-muted-foreground" />
        )}
      </button>

      {open ? (
        <div className="divide-y divide-border/40">
          {groups.map((group) => (
            <NodeGroupCard
              key={group.nodeId}
              group={group}
              open={openNodes[group.nodeId] ?? true}
              onToggle={() =>
                setOpenNodes((prev) => ({
                  ...prev,
                  [group.nodeId]: !(prev[group.nodeId] ?? true),
                }))
              }
              onChange={onChange}
              disabled={disabled}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function NodeGroupCard({
  group,
  open,
  onToggle,
  onChange,
  disabled,
}: {
  group: NodeGroup;
  open: boolean;
  onToggle: () => void;
  onChange: (nodeId: string, key: string, value: ParamValue) => void;
  disabled?: boolean;
}) {
  const { t, tToolName } = useI18n();
  return (
    <div className="bg-muted/20">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-2 text-left transition-colors hover:bg-muted/40"
      >
        <Icon name={group.icon} className="size-3.5 text-muted-foreground" />
        <span className="text-[13px] font-medium">
          {tToolName(group.manifestId, group.manifestName)}
        </span>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground">
          {group.fields.length}{" "}
          {t(group.fields.length === 1 ? "runner.param" : "runner.params")}
        </span>
        {open ? (
          <ChevronUp className="size-3.5 text-muted-foreground" />
        ) : (
          <ChevronDown className="size-3.5 text-muted-foreground" />
        )}
      </button>
      {open ? (
        <div className="space-y-3 px-4 pb-4 pt-2">
          {group.groups.map((subgroup, index) => (
            <div
              key={subgroup.title}
              className={cn(index > 0 && "border-t border-border/30 pt-3")}
            >
              <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {subgroup.title}
              </p>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {subgroup.fields.map((field) => (
                  <ParamField
                    key={field.def.key}
                    param={field.def}
                    value={field.value}
                    onChange={(value) =>
                      onChange(group.nodeId, field.def.key, value)
                    }
                    disabled={disabled}
                    idPrefix={`adv-${group.nodeId}`}
                    metaLabel={field.def.key.toUpperCase()}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
