"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Play,
  RotateCcw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ParamValue,
  PortDef,
  StoredFile,
  StoredWorkflow,
  Value,
} from "@/lib/types";
import type { ToolManifest } from "@/lib/tools/types";
import { getManifest, getNodeDefinition } from "@/lib/tools/registry";
import { resolvePorts } from "@/lib/engine/ports";
import { isBinary } from "@/lib/engine/values";
import { isBinaryPort, isListPort } from "@/lib/utils/ports";
import { getExecution } from "@/lib/execution";
import { useFiles } from "@/lib/hooks/useFiles";
import { useRuns } from "@/lib/hooks/useRuns";
import { usePreferences } from "@/lib/hooks/usePreferences";
import { renderVariables } from "@/lib/tools/impl/html";
import { InputField } from "@/components/runner/InputField";
import { AdvancedPanel } from "@/components/runner/AdvancedPanel";
import {
  LiveHtmlPreview,
  OutputPanel,
} from "@/components/runner/OutputPanel";
import { SecretsPanel, type RequiredSecret } from "@/components/runner/SecretsPanel";
import { Button } from "@/components/ui/button";
import { uid } from "@/lib/utils/id";
import { cn } from "@/lib/utils";

interface WorkflowRunnerProps {
  workflow: StoredWorkflow;
  /** Manifest without the non-serializable `load` function. */
  manifest: Omit<ToolManifest, "load">;
  source?: string;
  /** Hide the title/description header when the parent page already renders one. */
  hideHeader?: boolean;
}

function valueMatchesPort(value: Value, port: PortDef): boolean {
  if (value === undefined || value === null) return false;
  if (port.type.endsWith("[]")) {
    return Array.isArray(value)
      ? value.length > 0
      : isBinary(value) || typeof value !== "object";
  }
  if (["pdf", "image", "file"].includes(port.type.replace("[]", ""))) {
    return isBinary(value);
  }
  if (port.type === "boolean") return typeof value === "boolean";
  if (typeof value === "string" && value === "" && !port.optional) return false;
  return true;
}

const HTML_NODE_TYPES = ["html.template", "html.preview", "html.toPdf"];

export function WorkflowRunner({
  workflow,
  manifest,
  source = "workflow",
  hideHeader = false,
}: WorkflowRunnerProps) {
  const { preferences } = usePreferences();
  const { add: addFile } = useFiles();
  const { add: addRun } = useRuns();

  const inputs = resolvePorts(manifest.inputs, {});
  const outputs = resolvePorts(manifest.outputs, {});

  const inputNodes = useMemo(
    () =>
      workflow.nodes
        .filter((node) => node.type === "io.input")
        .sort((a, b) => a.y - b.y),
    [workflow]
  );
  /** Input names that actually feed a node — unwired ones do nothing. */
  const wiredInputNames = useMemo(() => {
    const names = new Set<string>();
    for (const node of inputNodes) {
      const name = String(node.params.name ?? "").trim();
      if (!name) continue;
      if (workflow.edges.some((edge) => edge.from === node.id)) names.add(name);
    }
    return names;
  }, [workflow, inputNodes]);
  const outputNodes = useMemo(
    () =>
      workflow.nodes
        .filter((node) => node.type === "io.output")
        .sort((a, b) => a.y - b.y),
    [workflow]
  );

  const requiredSecrets = useMemo<RequiredSecret[]>(() => {
    const map = new Map<string, RequiredSecret>();
    for (const node of workflow.nodes) {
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
  }, [workflow]);
  const defaultValues = useMemo(() => {
    const out: Record<string, Value> = {};
    for (const port of inputs) {
      if (port.default) out[port.key] = coerceDefault(port.type, port.default);
    }
    return out;
  }, [inputs]);

  const [values, setValues] = useState<Record<string, Value>>(() => {
    const out = { ...defaultValues };
    if (preferences.autoSaveDrafts && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`pipr.workflow.values.${workflow.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, Value>;
          for (const [k, v] of Object.entries(parsed)) {
            if (v !== undefined && !isBinary(v)) out[k] = v;
          }
        }
      } catch {
        // ignore invalid draft
      }
    }
    return out;
  });

  const [nodeOverrides, setNodeOverrides] = useState<
    Record<string, Record<string, ParamValue>>
  >(() => {
    if (preferences.autoSaveDrafts && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`pipr.workflow.overrides.${workflow.id}`);
        if (raw) {
          return stripSecretOverrides(
            workflow,
            JSON.parse(raw) as Record<string, Record<string, ParamValue>>
          );
        }
      } catch {
        // ignore
      }
    }
    return {};
  });

  useEffect(() => {
    if (!preferences.autoSaveDrafts) return;
    const serializable: Record<string, Value> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v === undefined || isBinary(v)) continue;
      if (Array.isArray(v) && v.some(isBinary)) continue;
      serializable[k] = v;
    }
    try {
      localStorage.setItem(`pipr.workflow.values.${workflow.id}`, JSON.stringify(serializable));
    } catch {
      // storage full
    }
  }, [workflow.id, values, preferences.autoSaveDrafts]);

  useEffect(() => {
    if (!preferences.autoSaveDrafts) return;
    try {
      localStorage.setItem(
        `pipr.workflow.overrides.${workflow.id}`,
        JSON.stringify(stripSecretOverrides(workflow, nodeOverrides))
      );
    } catch {
      // storage full
    }
  }, [workflow, nodeOverrides, preferences.autoSaveDrafts]);

  const [running, setRunning] = useState(false);
  const [outputsResult, setOutputsResult] = useState<Record<string, Value> | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [autosaved, setAutosaved] = useState<string[]>([]);

  const updateValue = (key: string, value: Value) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const updateOverride = (
    nodeId: string,
    key: string,
    value: ParamValue
  ) =>
    setNodeOverrides((prev) => ({
      ...prev,
      [nodeId]: { ...(prev[nodeId] ?? {}), [key]: value },
    }));

  const previewNode = useMemo(
    () =>
      HTML_NODE_TYPES.map((type) =>
        workflow.nodes.find((node) => node.type === type)
      ).find(Boolean) ?? null,
    [workflow]
  );

  const previewHtml = useMemo(() => {
    if (!previewNode) return null;
    const node =
      workflow.nodes.find((item) => item.type === "html.template") ?? previewNode;
    let template = String(node.params.html ?? "");
    if (!template) {
      const htmlEdge = workflow.edges.find(
        (edge) => edge.to === node.id && edge.toPort === "html"
      );
      const src = htmlEdge
        ? workflow.nodes.find((item) => item.id === htmlEdge.from)
        : undefined;
      template = String(src?.params.html ?? "");
    }
    if (!template) return null;

    const varEdge = workflow.edges.find(
      (edge) => edge.to === node.id && edge.toPort === "$variables"
    );
    const varSrc = varEdge
      ? workflow.nodes.find((item) => item.id === varEdge.from)
      : undefined;
    let variables: unknown = node.params.variables ?? "";
    if (varSrc?.type === "json.build") {
      const keys = String(varSrc.params.keys ?? "a,b,c,d")
        .split(",")
        .map((key) => key.trim());
      const built: Record<string, unknown> = {};
      for (const edge of workflow.edges.filter((item) => item.to === varSrc.id)) {
        const inputNode = workflow.nodes.find((item) => item.id === edge.from);
        if (inputNode?.type !== "io.input") continue;
        const name = String(inputNode.params.name ?? "");
        const index = ["a", "b", "c", "d"].indexOf(edge.toPort);
        built[keys[index] ?? edge.toPort] = values[name] ?? "";
      }
      variables = built;
    }
    return renderVariables(template, variables);
  }, [previewNode, workflow, values]);

  const previewTitle = useMemo(() => {
    const textOutput = outputs.find((port) => port.type === "text");
    return textOutput?.label || "Invoice";
  }, [outputs]);

  const displayOutputs = useMemo(() => {
    if (!outputsResult) return null;
    const entries = Object.entries(outputsResult);
    // Show HTML/text previews above binary files, like a studio canvas.
    entries.sort((a, b) => Number(isBinary(a[1])) - Number(isBinary(b[1])));
    return Object.fromEntries(entries) as Record<string, Value>;
  }, [outputsResult]);

  const validate = (): string | null => {
    for (const port of inputs) {
      if (port.optional) continue;
      if (!valueMatchesPort(values[port.key], port)) {
        return `Add a value for "${port.label}"`;
      }
    }
    return null;
  };

  const run = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      toast.error(problem);
      return;
    }
    setError(null);
    setRunning(true);
    setOutputsResult(null);
    setElapsed(null);
    const started = performance.now();
    try {
      const result = await getExecution().runWorkflow({
        workflowId: workflow.id,
        inputs: { ...values },
        params: {},
        nodeOverrides,
      });
      const ms = Math.round(performance.now() - started);
      setElapsed(ms);
      setOutputsResult(result.outputs);

      const saved: string[] = [];
      if (preferences.autosaveOutputs) {
        for (const [, value] of Object.entries(result.outputs)) {
          await collect(value, source, addFile, saved);
        }
      }
      setAutosaved(saved);
      if (saved.length) {
        toast.success(
          `${saved.length} file${saved.length === 1 ? "" : "s"} saved to Files`
        );
      }

      await addRun({
        id: uid(12),
        at: Date.now(),
        title: workflow.name,
        workflowId: workflow.id,
        ok: true,
        ms,
        outputs: Object.entries(result.outputs).map(([k, v]) =>
          isBinary(v) ? v.name : `${k}: ${JSON.stringify(v)?.slice(0, 60) ?? ""}`
        ),
        nodeStats: result.nodeStats,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error(message);
      await addRun({
        id: uid(12),
        at: Date.now(),
        title: workflow.name,
        ok: false,
        ms: Math.round(performance.now() - started),
        outputs: [],
        error: message,
        workflowId: workflow.id,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {!hideHeader ? (
        <header className="flex flex-col gap-1.5">
          <h2 className="text-lg font-semibold tracking-tight">{workflow.name}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {workflow.desc}
          </p>
        </header>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-6">
          <SecretsPanel secrets={requiredSecrets} />

          <section className="overflow-hidden rounded-lg bg-muted/40">
            <header className="flex items-center justify-between gap-2 border-b border-border/40 px-4 py-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Workflow inputs
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground">
                {inputs.length} field{inputs.length === 1 ? "" : "s"}
              </span>
            </header>
            {inputNodes.length ? (
              <div className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2">
                {inputs.map((port) => {
                  // File/list/json fields span the full row — the wrapper, not
                  // InputField, is the grid item here, so the span lives here.
                  // Multiline text (textarea ports) also spans the full row.
                  const full =
                    isBinaryPort(port.type) ||
                    isListPort(port.type) ||
                    port.type === "json" ||
                    port.multiline === true;
                  return (
                    <div
                      key={port.key}
                      className={cn("space-y-1", full && "sm:col-span-full")}
                    >
                      <InputField
                        port={port}
                        value={values[port.key]}
                        onChange={(value) => updateValue(port.key, value)}
                        disabled={running}
                      />
                      {wiredInputNames.has(port.key) ? null : (
                        <p className="text-[11px] leading-4 text-amber-600/90 dark:text-amber-500/80">
                          Not wired to any node in the editor — filling this in
                          changes nothing.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="px-4 py-5 text-sm text-muted-foreground">
                This workflow has no inputs — just run it.
              </p>
            )}
          </section>

          <AdvancedPanel
            workflow={workflow}
            nodeOverrides={nodeOverrides}
            onChange={(nodeId, key, value) => updateOverride(nodeId, key, value)}
            disabled={running}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={run} disabled={running} variant="run" size="lg">
              {running ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Running…
                </>
              ) : (
                <>
                  <Play />
                  Run workflow
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="rounded-full"
              disabled={running}
              onClick={() => {
                setValues(defaultValues);
                setNodeOverrides({});
                try {
                  localStorage.removeItem(`pipr.workflow.values.${workflow.id}`);
                  localStorage.removeItem(`pipr.workflow.overrides.${workflow.id}`);
                } catch {
                  // ignore
                }
                toast.success("Workflow inputs reset");
              }}
            >
              <RotateCcw className="size-4" />
              Reset
            </Button>
            {elapsed !== null ? (
              <span className="rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                {elapsed} ms
              </span>
            ) : null}
            {autosaved.length ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                <Save className="size-3" />
                {autosaved.length} saved
              </span>
            ) : null}
          </div>

          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive">
              {error}
            </div>
          ) : null}

          {outputNodes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              This workflow has no explicit outputs.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 lg:col-span-6">
          {displayOutputs ? (
            <OutputPanel
              outputs={displayOutputs}
              source={`${source}:${workflow.id}`}
            />
          ) : previewHtml !== null ? (
            <LiveHtmlPreview html={previewHtml} title={previewTitle} />
          ) : (
            <section className="dot-grid flex min-h-[420px] items-center justify-center rounded-lg bg-muted/40">
              <p className="text-sm text-muted-foreground">Output appears here</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

async function collect(
  value: Value,
  source: string,
  addFile: (file: StoredFile) => Promise<void>,
  saved: string[]
): Promise<void> {
  if (isBinary(value)) {
    const stored: StoredFile = {
      id: uid(12),
      kind: value.kind,
      name: value.name,
      mime: value.mime,
      size: value.bytes.length,
      bytes: value.bytes,
      createdAt: Date.now(),
      source,
    };
    await addFile(stored);
    saved.push(stored.name);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value as unknown[]) {
      await collect(item as Value, source, addFile, saved);
    }
  }
}

function coerceDefault(type: string, raw: string): Value {
  const base = type.replace("[]", "");
  if (base === "number") return Number(raw);
  if (base === "boolean") return raw === "true";
  if (base === "json") {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  return raw;
}

/**
 * Secret params must never be written to localStorage drafts. Keep everything
 * else, drop params whose manifest declares `secret: true`. Node ids may be
 * nested paths ("parentId/innerNodeId") pointing inside nested workflows.
 */
function stripSecretOverrides(
  workflow: Pick<StoredWorkflow, "nodes" | "edges">,
  overrides: Record<string, Record<string, ParamValue>>
): Record<string, Record<string, ParamValue>> {
  const out: Record<string, Record<string, ParamValue>> = {};
  for (const [nodeId, params] of Object.entries(overrides)) {
    const secretKeys = new Set(secretKeysAtPath(workflow, nodeId));
    const kept: Record<string, ParamValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (!secretKeys.has(key)) kept[key] = value;
    }
    if (Object.keys(kept).length) out[nodeId] = kept;
  }
  return out;
}

function secretKeysAtPath(
  workflow: Pick<StoredWorkflow, "nodes" | "edges">,
  nodeId: string
): string[] {
  const [first, ...rest] = nodeId.split("/");
  const node = workflow.nodes.find((item) => item.id === first);
  if (!node) return [];
  const manifest = getManifest(node.type);
  const keys = (manifest?.params ?? [])
    .filter((param) => param.secret)
    .map((param) => param.key);
  if (!rest.length) return keys;
  const def = getNodeDefinition(node.type);
  if (!def?.workflow) return [];
  return secretKeysAtPath(def.workflow, rest.join("/"));
}
