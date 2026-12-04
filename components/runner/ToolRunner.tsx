"use client";

import { useEffect, useMemo, useState } from "react";
import { FileOutput, LoaderCircle, Play, RotateCcw, Save, Star, X } from "lucide-react";
import { toast } from "sonner";
import type {
  ParamValue,
  PortDef,
  StoredFile,
  Value,
} from "@/lib/types";
import type { ToolManifest } from "@/lib/tools/types";
import { resolvePorts } from "@/lib/engine/ports";
import { isBinary } from "@/lib/engine/values";
import { getExecution } from "@/lib/execution";
import { useFiles } from "@/lib/hooks/useFiles";
import { useRuns } from "@/lib/hooks/useRuns";
import { usePreferences } from "@/lib/hooks/usePreferences";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { InputField } from "./InputField";
import { ParamField } from "./ParamField";
import { PagePicker, type PagePickerMode } from "@/components/pdf/PagePicker";
import { LiveHtmlPreview, OutputPanel } from "./OutputPanel";
import { Button } from "@/components/ui/button";
import { uid } from "@/lib/utils/id";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { renderVariables } from "@/lib/tools/impl/html";

// Note: secret params (e.g. unlock password) are still rendered as masked
// inputs; the `remembered` useEffect strips them from localStorage drafts.


interface ToolRunnerProps {
  /** Manifest without the non-serializable `load` function. */
  manifest: Omit<ToolManifest, "load">;
  /** Optional default params from saved drafts/preferences. */
  initialParams?: Record<string, ParamValue>;
  /** Optional initial inputs. */
  initialInputs?: Record<string, Value>;
  /** Source label saved with each auto-saved output. */
  source?: string;
  /** Compact layout (used inside workflow inputs). */
  compact?: boolean;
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

export function ToolRunner({
  manifest,
  initialParams,
  initialInputs,
  source = "run",
  compact = false,
  hideHeader = false,
}: ToolRunnerProps) {
  const { t, tToolName, tToolDesc } = useI18n();
  const { preferences } = usePreferences();
  const { files, add: addFile } = useFiles();
  const { add: addRun } = useRuns();
  const { toggle: toggleSaved, isSaved: isSavedFn } = useSavedContext();

  const paramDefaults = useMemo(() => {
    const out: Record<string, ParamValue> = {};
    for (const param of manifest.params) out[param.key] = param.default;
    return out;
  }, [manifest]);

  const remembered = useMemo(() => {
    if (!preferences.autoSaveDrafts) return paramDefaults;
    try {
      const raw = localStorage.getItem(`pipr.tool.params.${manifest.id}`);
      if (!raw) return paramDefaults;
      const parsed = JSON.parse(raw) as Record<string, ParamValue>;
      const merged = { ...paramDefaults };
      for (const param of manifest.params) {
        if (param.secret) continue;
        if (parsed[param.key] !== undefined) merged[param.key] = parsed[param.key];
      }
      return merged;
    } catch {
      return paramDefaults;
    }
  }, [manifest, paramDefaults, preferences.autoSaveDrafts]);

  const [params, setParams] = useState<Record<string, ParamValue>>(() => ({
    ...paramDefaults,
    ...remembered,
    ...initialParams,
  }));

  const [inputs, setInputs] = useState<Record<string, Value>>(() => {
    const portList = resolvePorts(manifest.inputs, params);
    const out: Record<string, Value> = {};
    if (preferences.autoSaveDrafts && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`pipr.tool.inputs.${manifest.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, Value>;
          for (const port of portList) {
            if (!port.isParam && parsed[port.key] !== undefined && !isBinary(parsed[port.key])) {
              out[port.key] = parsed[port.key];
            }
          }
        }
      } catch {
        // ignore invalid stored draft
      }
    }
    for (const port of portList) {
      const provided = initialInputs?.[port.key];
      if (provided !== undefined) out[port.key] = provided;
    }
    return out;
  });

  const [running, setRunning] = useState(false);
  const [outputs, setOutputs] = useState<Record<string, Value> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [autosaved, setAutosaved] = useState<string[]>([]);

  useEffect(() => {
    if (!preferences.autoSaveDrafts) return;
    const safe: Record<string, ParamValue> = {};
    for (const [key, value] of Object.entries(params)) {
      const param = manifest.params.find((p) => p.key === key);
      if (param?.secret) continue;
      safe[key] = value;
    }
    try {
      localStorage.setItem(`pipr.tool.params.${manifest.id}`, JSON.stringify(safe));
    } catch {
      // storage full
    }
  }, [manifest, params, preferences.autoSaveDrafts]);

  useEffect(() => {
    if (!preferences.autoSaveDrafts) return;
    const serializable: Record<string, Value> = {};
    for (const [key, value] of Object.entries(inputs)) {
      if (value === undefined || isBinary(value)) continue;
      if (Array.isArray(value) && value.some(isBinary)) continue;
      serializable[key] = value;
    }
    try {
      localStorage.setItem(`pipr.tool.inputs.${manifest.id}`, JSON.stringify(serializable));
    } catch {
      // storage full
    }
  }, [manifest.id, inputs, preferences.autoSaveDrafts]);

  const allInputPorts = useMemo(
    () => resolvePorts(manifest.inputs, params),
    [manifest, params]
  );
  const nonParamInputs = allInputPorts.filter((port) => !port.isParam);

  const updateParam = (key: string, value: ParamValue) =>
    setParams((prev) => ({ ...prev, [key]: value }));

  const updateInput = (key: string, value: Value) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const validate = (): string | null => {
    for (const port of allInputPorts) {
      if (port.isParam) continue;
      if (port.optional) continue;
      if (!valueMatchesPort(inputs[port.key], port)) {
        return `Add a ${port.label} first`;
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
    setOutputs(null);
    setElapsed(null);
    const started = performance.now();
    try {
      const result = await getExecution().runTool({
        toolId: manifest.id,
        inputs: { ...inputs },
        params: { ...params },
      });
      const ms = Math.round(performance.now() - started);
      setElapsed(ms);
      // Tools are specialized views: hide outputs the manifest curates away
      // (they stay available as node ports in the editor, and in history).
      const hidden = new Set(manifest.ui?.hideOutputs ?? []);
      const visible = Object.fromEntries(
        Object.entries(result.outputs).filter(([key]) => !hidden.has(key))
      );
      setOutputs(visible);

      const saved: string[] = [];
      if (preferences.autosaveOutputs) {
        for (const [, value] of Object.entries(result.outputs)) {
          await collect(value, source, addFile, saved);
        }
      }
      setAutosaved(saved);
      if (saved.length) {
        toast.success(`${saved.length} file${saved.length === 1 ? "" : "s"} saved to Files`);
      }

      await addRun({
        id: uid(12),
        at: Date.now(),
        title: manifest.name,
        toolId: manifest.id,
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
        title: manifest.name,
        toolId: manifest.id,
        ok: false,
        ms: Math.round(performance.now() - started),
        outputs: [],
        error: message,
      });
    } finally {
      setRunning(false);
    }
  };

  const pagePickerConfig = manifest.ui?.pagePicker;
  const hiddenParamKeys = useMemo(
    () => new Set(manifest.ui?.hideParams ?? []),
    [manifest]
  );
  const visibleParams = useMemo(
    () => manifest.params.filter((param) => !hiddenParamKeys.has(param.key)),
    [manifest, hiddenParamKeys]
  );
  const pagePickerInput = pagePickerConfig
    ? inputs[pagePickerConfig.input]
    : undefined;
  const isPdfForPicker =
    pagePickerConfig && isBinary(pagePickerInput) && (pagePickerInput as { kind: string }).kind === "pdf";
  const paramForPicker = pagePickerConfig?.param ?? null;

  const canRun = !running;
  const liveHtml = useMemo(() => {
    if (
      manifest.id !== "html.template" &&
      manifest.id !== "html.toPdf" &&
      manifest.id !== "html.preview"
    ) {
      return null;
    }
    const raw =
      typeof inputs.html === "string" && inputs.html
        ? inputs.html
        : String(params.html ?? "");
    return renderVariables(raw, params.variables ?? {});
  }, [manifest.id, inputs.html, params.html, params.variables]);

  return (
    <div className={cn("flex flex-col gap-4", compact && "gap-3")}>
      {!hideHeader ? (
        <header className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {tToolName(manifest.id, manifest.name)}
            </h2>
            <button
              type="button"
              onClick={() => toggleSaved(manifest.kind === "workflow" ? "workflow" : "tool", manifest.id)}
              aria-pressed={isSavedFn(
                manifest.kind === "workflow" ? "workflow" : "tool",
                manifest.id
              )}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:bg-accent/60",
                isSavedFn(
                  manifest.kind === "workflow" ? "workflow" : "tool",
                  manifest.id
                ) && "text-warning"
              )}
              aria-label={t("common.star")}
            >
              <Star
                className={cn(
                  "size-4",
                  isSavedFn(
                    manifest.kind === "workflow" ? "workflow" : "tool",
                    manifest.id
                  ) && "fill-current"
                )}
              />
            </button>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {tToolDesc(manifest.id, manifest.description)}
          </p>
        </header>
      ) : null}

      <div className={cn(!compact && "grid items-start gap-4 lg:grid-cols-12")}>
        <div className={cn("flex flex-col gap-4", !compact && "lg:col-span-7")}>
          <section className="overflow-hidden rounded-lg bg-muted/40">
            <header className="flex items-center justify-between gap-2 border-b border-border/40 px-4 py-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {t("tools.inputs")}
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground">
                {nonParamInputs.length + visibleParams.length}{" "}
                {t(
                  nonParamInputs.length + visibleParams.length === 1
                    ? "common.field"
                    : "common.fields"
                )}
              </span>
            </header>
            {nonParamInputs.length || visibleParams.length ? (
              <div className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2">
                {nonParamInputs.map((port) => (
                  <InputField
                    key={port.key}
                    port={port}
                    value={inputs[port.key]}
                    onChange={(value) => updateInput(port.key, value)}
                    disabled={running}
                  />
                ))}
                {visibleParams.map((param) => (
                  <ParamField
                    key={param.key}
                    param={param}
                    value={params[param.key]}
                    onChange={(value) => updateParam(param.key, value)}
                    disabled={running}
                    idPrefix={`${manifest.id}-${param.key}`}
                  />
                ))}
              </div>
            ) : (
              <p className="px-4 py-5 text-sm text-muted-foreground">
                {t("runner.nothingToFill")}
              </p>
            )}
          </section>

          {isPdfForPicker && paramForPicker ? (
            <section className="overflow-hidden rounded-lg bg-muted/40">
              <header className="flex items-center justify-between gap-2 border-b border-border/40 px-4 py-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {t("runner.pickPages")}
                </h3>
                <span className="font-mono text-[11px] uppercase text-muted-foreground">
                  {(pagePickerConfig?.mode as PagePickerMode) ?? "include"}
                </span>
              </header>
              <div className="p-4">
                <PagePicker
                  pdf={pagePickerInput as unknown as Parameters<typeof PagePicker>[0]["pdf"]}
                  mode={(pagePickerConfig?.mode as PagePickerMode) ?? "include"}
                  value={String(params[paramForPicker] ?? "")}
                  onChange={(next) => updateParam(paramForPicker, next)}
                  disabled={running}
                />
              </div>
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={run} disabled={!canRun} variant="run" size="lg" className="min-w-40">
              {running ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  {t("common.running")}
                </>
              ) : (
                <>
                  <Play />
                  {t("common.run")}
                </>
              )}
            </Button>
            {manifest.params.length ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="rounded-full"
                disabled={running}
                onClick={() => {
                  setParams(paramDefaults);
                  try {
                    localStorage.removeItem(`pipr.tool.params.${manifest.id}`);
                  } catch {
                    // ignore
                  }
                  toast.success(t("runner.optionsReset"));
                }}
              >
                <RotateCcw className="size-4" />
                {t("runner.reset")}
              </Button>
            ) : null}
            {elapsed !== null ? (
              <span className="rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground">
                {elapsed} ms
              </span>
            ) : null}
            {autosaved.length ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground">
                <Save className="size-3" />
                {t("runner.autoSaved", { count: autosaved.length })}
              </span>
            ) : null}
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
              <X className="size-3.5 shrink-0 translate-y-0.5" />
              <span className="break-words">{error}</span>
            </div>
          ) : null}
        </div>

        <div className={cn("flex flex-col gap-4", !compact && "lg:col-span-5")}>
          {outputs ? (
            <OutputPanel outputs={outputs} source={`${source}:${manifest.id}`} />
          ) : liveHtml !== null && !compact ? (
            <LiveHtmlPreview html={liveHtml} title={manifest.name} />
          ) : !compact ? (
            <section className="dot-grid flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/40 px-6 py-10 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground shadow-sm">
                <FileOutput className="size-5" />
              </span>
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  {t("runner.outputHere")}
                </p>
                <p className="mx-auto max-w-[280px] text-xs leading-5 text-muted-foreground">
                  {t("runner.outputHereDesc")}
                </p>
              </div>
            </section>
          ) : null}

          {files.length && preferences.autosaveOutputs ? (
            <p className="text-xs text-muted-foreground">
              {t("runner.autoSavedNote")}
            </p>
          ) : null}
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
