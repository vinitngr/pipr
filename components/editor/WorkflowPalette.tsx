"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { listAllManifests } from "@/lib/tools/registry";
import { CATEGORIES } from "@/lib/tools/categories";
import type { ToolManifest } from "@/lib/tools/types";
import { useLocalStorage } from "@/lib/hooks/useLocalStorage";
import { cn } from "@/lib/utils";
import { Icon } from "@/lib/icons";

interface Props {
  onPick: (manifest: ToolManifest) => void;
}

const OPEN_KEY = "pipr.editor.palette.open.v2";

const BASIC_IDS = [
  "io.input",
  "io.output",
  "io.secret",
  "const.text",
  "const.number",
  "const.boolean",
  "math.calculate",
  "object.remap",
  "json.stringify",
  "json.parse",
  "list.length",
  "list.first",
  "list.last",
  "list.join",
  "list.reverse",
  "list.sort",
  "text.trim",
  "text.split",
  "text.contains",
  "text.lowercase",
  "text.uppercase",
  "date.now",
  "date.format",
  "code.js",
  "api.request",
  "convert.base64ToFile",
  "convert.fileToBase64",
];

export function WorkflowPalette({ onPick }: Props) {
  const [open, setOpen] = useLocalStorage<Record<string, boolean>>(OPEN_KEY, {
    basics: true,
    pdf: false,
    generators: false,
    text: false,
    math: false,
    files: false,
    workflows: true,
  });
  const [query, setQuery] = useState("");

  const manifests = useMemo(() => listAllManifests(), []);
  const needle = query.trim().toLowerCase();

  const matches = (manifest: ToolManifest) => {
    if (!needle) return true;
    return [manifest.name, manifest.description, manifest.category, ...(manifest.keywords ?? [])]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  };

  const grouped = useMemo(() => {
    const map = new Map<string, ToolManifest[]>();
    map.set("basics", []);
    for (const category of CATEGORIES) {
      if (category.hidden) continue;
      map.set(category.id, []);
    }
    map.set("workflows", []);
    for (const manifest of manifests) {
      if (!matches(manifest)) continue;
      let bucket: string;
      if (manifest.kind === "workflow") bucket = "workflows";
      else if (manifest.hidden && BASIC_IDS.includes(manifest.id)) bucket = "basics";
      else if (manifest.hidden) continue; // other editor-only internals
      else bucket = manifest.category;
      const list = map.get(bucket);
      if (list) list.push(manifest);
    }
    return [...map.entries()].filter(([, items]) => items.length > 0 || !needle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifests, needle]);

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      <div className="border-b border-border px-3 pb-2 pt-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Palette
        </h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search nodes…"
            className="h-8 pl-8 text-xs"
          />
        </div>
        <p className="mt-2 text-[10px] leading-3.5 text-muted-foreground">
          Values typed on a node are used as-is. Wire a dot only when a value
          should come from upstream. List inputs (File list, PDF list…) take
          many wires — they gather everything connected.
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-1 pb-3" aria-label="Palette">
        {grouped.map(([categoryId, items]) => {
          const info = CATEGORIES.find((c) => c.id === categoryId);
          const label =
            categoryId === "workflows"
              ? "Workflows"
              : categoryId === "basics"
                ? "Basics"
                : (info?.label ?? categoryId);
          return (
            <Section
              key={categoryId}
              label={label}
              open={!!open[categoryId]}
              onToggle={() =>
                setOpen((prev) => ({ ...prev, [categoryId]: !prev[categoryId] }))
              }
              count={items.length}
            >
              {items.length ? (
                <ul className="space-y-0.5">
                  {items.map((manifest) => (
                    <li key={manifest.id}>
                      <button
                        type="button"
                        onClick={() => onPick(manifest)}
                        className={cn(
                          "group flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-xs transition-colors hover:border-foreground/15 hover:bg-accent/60"
                        )}
                      >
                        <Icon name={manifest.icon} className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate">{manifest.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {manifest.kind === "workflow"
                            ? "wf"
                            : categoryId === "basics"
                              ? "node"
                              : manifest.category.slice(0, 3)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-1 text-[11px] text-muted-foreground">
                  No matches.
                </p>
              )}
            </Section>
          );
        })}
      </nav>
    </div>
  );
}

function Section({
  label,
  open,
  onToggle,
  count,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
      >
        {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
        <span className="flex-1">{label}</span>
        {typeof count === "number" ? (
          <span className="rounded-sm bg-muted px-1 font-mono text-[10px]">{count}</span>
        ) : null}
      </button>
      {open ? <div className="pt-0.5">{children}</div> : null}
    </div>
  );
}
