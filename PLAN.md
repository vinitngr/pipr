# Pipr — Next.js Rebuild: Architecture & Implementation Plan

> **Audience:** the engineer/agent implementing this plan ("worker").
> **Source of truth for behaviour:** `pipr.html` (single-file prototype, 1,523 lines).
> **This document is the spec.** Follow it phase by phase, in order. Do not improvise a
> different architecture. If a detail is missing, choose the simplest option consistent
> with the decisions below and record it in `README.md` under "Decisions".

---

## 0. TL;DR for the worker

- Rebuild the prototype as a **Next.js 16.4.6 App Router + TypeScript + Tailwind CSS v4 +
  shadcn/ui** application, with **real routes instead of modals/tabs**.
- Everything runs **locally in the browser** (IndexedDB + in-browser execution), but all
  storage/execution/community access goes through **driver interfaces** so a cloud version
  is a config + driver change, **not a rewrite**.
- Tools are a **registry of lazy-loaded definitions**. Core tools = code "base images";
  built-in workflows = graphs composed of core tools ("derived images"); user workflows =
  graphs composed of both (nested, recursion-guarded).
- No raw HTML/CSS styling. Only Tailwind utility classes + design tokens in
  `app/globals.css` (variables are required for theming; no component CSS files).
- PDF tools that operate on pages (remove/extract/rotate/reorder/split) get a **visual page
  grid with thumbnails, selection and drag-reorder** (`pdfjs-dist`), not just a text input.
- Verify after **every** phase: `bun run lint`, `bunx tsc --noEmit`, and `bun run build`
  (plus `bun run test` once tests exist). Never leave the repo red between phases.

---

## 1. Product understanding (read `pipr.html` first)

The prototype contains five tabs and a modal-based runner:

| Prototype area | Behaviour to preserve |
| --- | --- |
| Tools (`renderTools`, L1079-1099) | Searchable, category-grouped cards of core tools + built-in workflows + user workflows, with typed input/output "port" tags. Clicking opens a runner modal. |
| Workflows (L1101-1160) | My workflows + built-ins, run/edit/duplicate/export/delete, import JSON bundle with dependencies. |
| Editor (L1191-1506) | Node graph editor: palette with search/categories, drag-drop nodes, pan/zoom canvas, typed ports, param ports (`$param`), cycle + type checking of connections, auto-layout ("Tidy"), save with versions (keep 15), draft autosave, run drawer with per-node status/results. |
| Files (L1162-1178) | IndexedDB library of output/uploaded files, upload/open/download/delete/clear, reusable as tool inputs. |
| History (L1180-1189) | Last 300 runs with status, ms, summary/error. |
| Core node registry (L529-772) | ~30 core tools across PDF / Generators / Text & Data / Files & Lists / Constants / Workflow I/O. |
| Built-in workflows (L784-844) | 7 composite workflows, incl. one nesting other workflows as nodes (`bw-cover-secure`). |
| Executor (L887-934) | Topological sequential execution, list gathering, param injection/coercion, per-node status, recursion guard, cycle error. |
| PDF security (L337-468) | Hand-written MD5/RC4/AES-128 encrypt+decrypt on top of `pdf-lib` object model. |
| ZIP (L470-489) | Hand-written store-only (no compression) ZIP writer + CRC32. |

**Warning:** `pipr.html` has deliberately corrupted tokens (e.g. `outpu:` instead of
`outputs:`, `para:` instead of `params:`, `typ 'pdf'`, `a ===last'`, `data.hah`,
`'Page {n} of otal}'`). **Never copy/paste it verbatim.** Port the *logic*, typing and
cleaning it as you go. The inline `PDFLib` script is stripped (L206-209) — we use the
`pdf-lib` npm package instead.

---

## 2. Hard requirements (from the product owner)

1. Next.js pages/routes for each workflow & tool — **no popups as primary UX**.
2. Tailwind classes only, shadcn/ui components, reusable components.
3. Colours via CSS variables; multiple themes must be switchable at runtime.
4. Extensible: 300+ tools later, language switcher, more settings — without refactors.
5. Local processing & storage now; cloud-ready architecture (minimal-change migration).
6. Reusable core-tool logic; compose higher-level tools from core tools (Docker analogy).
7. Saved/starred page for tools & workflows (local for now).
8. Rich interactive PDF upload + page visualisation before/along processing.
9. Community hub later: design the repository interface now, ship a local implementation.

---

## 3. Architecture decisions (ADRs)

### ADR-1 — Project layout (no `src/` dir)

Keep the existing root `app/`; path alias `@/*` already maps to the repo root.

```
app/                     # routes only: thin server components + metadata
components/              # React components (feature-grouped)
  ui/                    # shadcn/ui generated primitives (do not hand-edit API)
  layout/                # app shell: header, nav, page container, breadcrumbs
  tools/                 # ToolCard, ToolGrid, ToolSearch, CategorySection, RunPanel...
  runner/                # schema-driven generic runner (inputs + params + outputs)
  pdf/                   # upload, thumbnails, page grid, selection, reorder
  workflows/             # cards, import/export, publish, version list
  editor/                # React Flow canvas, nodes, palette, inspector, run drawer
  files/ history/ saved/ community/ settings/ home/
  providers/             # client providers (theme, i18n, data, toast)
lib/
  config.ts              # env-driven capability flags
  utils.ts               # shadcn cn() (created by CLI)
  types.ts               # shared value/port/param/graph TS types  (no runtime deps)
  utils/                 # format, id, download, ranges, template, text, zip, crypto
  engine/                # pure executor + graph validation + type compatibility
  tools/
    types.ts             # ToolManifest / ToolDefinition / ToolContext
    registry.ts          # resolution, search, lazy impl loading
    manifests/           # *lightweight* metadata only (safe to import everywhere)
    impl/                # implementations, dynamically imported, one file per tool
    builtins/            # built-in composite workflow graphs (JSON-ish TS modules)
  pdf/                   # pdf-lib services: document, pages, annotate, images, security
  storage/               # driver interfaces + local (IndexedDB) + remote stubs
  community/             # CommunityDriver interface + local impl
  execution/             # ExecutionDriver interface + local impl (+ remote stub)
  i18n/                  # dictionaries, provider, useI18n()
  hooks/                 # useWorkflows, useFiles, useRuns, useSaved, useLocalStorage...
  theme/                 # accent presets, provider
tests/                   # vitest unit tests (node environment)
public/pdf.worker.min.mjs  # copied from pdfjs-dist (phase 0)
```

**Why:** routes stay declarative; everything with logic lives in testable `lib/` modules
that never import React. UI never touches IndexedDB/pdf-lib directly — it calls hooks →
drivers/services. This is the decoupling that makes the cloud version cheap.

### ADR-2 — Local-first with drivers (ports & adapters)

Three capabilities are abstracted. Selection is via `lib/config.ts`:

```ts
// lib/config.ts
export const config = {
  storage:   (process.env.NEXT_PUBLIC_PIPR_STORAGE   ?? "local") as "local" | "remote",
  execution: (process.env.NEXT_PUBLIC_PIPR_EXECUTION ?? "local") as "local" | "remote",
  community: (process.env.NEXT_PUBLIC_PIPR_COMMUNITY ?? "local") as "local" | "remote",
  appName: "Pipr",
  maxRuns: 300,
  maxVersions: 15,
} as const;
```

- `lib/storage/types.ts`: `StorageDriver` with `workflows`, `files`, `runs`, `saved`
  repositories (CRUD + list + clear). Fully typed async methods.
- `lib/storage/local/`: IndexedDB implementation using `idb`. Singleton, client-only,
  lazily opened (`openDB("pipr", 1, { upgrade })`).
- `lib/storage/remote/`: HTTP implementation **skeleton only** — same interface, methods
  call `fetch("/api/...")`; endpoints are out of scope, so methods throw
  `new Error("Remote storage is not configured in this build")` behind a clear TODO. It
  must compile; it is never active by default.
- `lib/storage/index.ts`: `getStorage(): StorageDriver` picks the driver from `config`.
- `lib/execution/types.ts`: `ExecutionDriver.runTool(request, onEvent)` and
  `runWorkflow(request, onEvent)`; `LocalExecutionDriver` calls the engine directly;
  `RemoteExecutionDriver` is a compiling stub posting to `/api/execute` (TODO).
- `lib/community/`: `CommunityDriver` = `list/query/get/publish/unpublish/install`.
  `LocalCommunityDriver` serves user workflows flagged `publishedAt` (stored locally) plus
  the built-in catalogue; remote is a stub.

**Rule:** components/hooks import `getStorage()` / `getExecution()` / `getCommunity()`.
Never `indexedDB`, `localStorage` (except via `lib/hooks/useLocalStorage`) or `fetch`
directly inside a feature component.

### ADR-3 — Unified tool model (core + composite)

```ts
// lib/tools/types.ts
export type ToolKind = "core" | "workflow";
export interface ToolManifest {          // cheap, statically imported, SEO/search safe
  id: string;                            // "pdf.merge" | "wf:bw-secure" | "wf:<userId>"
  kind: ToolKind;
  name: string;                          // i18n key fallback = English string
  category: ToolCategory;                // "pdf" | "generators" | "text" | "files" | "workflow" | ...
  description: string;
  icon: string;                          // lucide icon name string, mapped in one place
  keywords?: string[];
  runtime: "browser" | "shared";         // shared = also safe on a future server
  inputs: PortDef[];                     // for kind="workflow": derived from graph io nodes
  outputs: PortDef[];
  params: ParamDef[];
  ui?: ToolUiHints;                      // e.g. pdf page-picker wiring (see ADR-7)
  load: () => Promise<ToolRunner>;       // dynamic import — keeps 300+ tools cheap
}
export type ToolRunner =
  | { kind: "core"; run: RunFn }                       // implementation of a core tool
  | { kind: "workflow"; graph: WorkflowGraph };        // composite: engine executes graph
```

- `ToolRegistry` (`lib/tools/registry.ts`) merges: core manifests + built-in workflow
  manifests + user workflow manifests (from storage, resolved via an async
  `refreshWorkflows()`), exposes `list()`, `search(query, filters)`, `get(id)`,
  `getCategories()`, `getRunner(id)` (memoised dynamic import).
- Workflow-as-node is exactly the prototype's `wf:<id>` mechanism, including derived input
  ports from `io.input` nodes, output type inference with depth cap 6, and recursion guard
  via an execution `stack`.
- Category metadata (label, order, icon) lives in `lib/tools/categories.ts`; adding a
  category or tool never touches UI code.

**Adding tool #301 later = add manifest + impl file + one line in the barrel index.** This
is a hard acceptance criterion (see §13).

### ADR-4 — Pure, framework-free execution engine

`lib/engine/` imports nothing from React/DOM/Next. Values match the prototype:

```ts
// lib/types.ts
export type ValueType = "pdf" | "image" | "file" | "text" | "number" | "boolean" | "json" | "any";
export type PortType = ValueType | `${ValueType}[]`;
export interface BinaryValue { kind: "pdf" | "image" | "file"; name: string; mime: string; bytes: Uint8Array }
export type Value = BinaryValue | string | number | boolean | object | Value[] | null | undefined;
```

Modules and required semantics (port from `pipr.html` L296-335, L851-934, L156-... ):

- `values.ts` — `isBinary`, `isList`, `baseOf`, `summarize`, `asText`, `coerce`,
  `fileToValue`, `mkPdf`, `mkFile`.
- `compatibility.ts` — `areTypesCompatible(out, in)` exactly as `compat()` L294-299:
  `any` always matches; `file` accepts `pdf|image`; `text` accepts `number|boolean`;
  a list output may feed a list input; a list output may not feed a scalar input.
- `ports.ts` — `getPorts(node, def)` = declared IO + `$param` input ports unless
  `noParamPorts`; param port type mapping number/checkbox/text (L877); supports
  inputs/outputs as functions of params (needed by `io.input`).
- `graph.ts` — `topologicalOrder`, `detectCycle`, `validateWorkflow` (unique io names,
  non-empty name, known node types, connection validity, self-nesting/dependency cycles
  via `dependsOn` L930-934).
- `execute.ts` — `executeGraph(graph, externalInputs, ctx)`:
  topological order (queue seeded by `x` then `y` ascending), gather list inputs from all
  inbound edges **sorted by source node `y`** (flattening arrays), single-value inputs take
  the first edge, `$param` edges override params via `coerce`, required unconnected input →
  descriptive error including the tool name, per-node `onStatus(id, "running"|"done"|"error",
  { out?, ms?, error? })`, `await sleep(0)` between nodes to keep the UI responsive,
  io.output collection keyed by param `name`, `AbortSignal` check before each node.
- `runTool.ts` — single entry used by both the tool page and the workflow runner:
  resolves the runner (core fn vs nested `executeGraph`), normalises outputs, times the run,
  emits structured `RunRecord`.

**Testability:** engine + most core tools run in Node under Vitest (`pdf-lib`, `crypto.subtle`
and `TextEncoder` are available in Node 20+). Browser-only impls (`pdf.fromImages` canvas
fallback, pdf.js preview) are marked `runtime: "browser"` and mocked/skipped in Node tests.

### ADR-5 — PDF services layer (the real "core" reuse)

Tools must be thin. All PDF logic lives in services reused by many tools:

| Module | Contents (ported from) |
| --- | --- |
| `lib/pdf/document.ts` | `loadPdf(value)` (friendly encrypted-message), `savePdf`, `requirePdf`, `getPdfInfo`, `PAGE_SIZES`, `hexToRgb` (L311-319, L659-669) |
| `lib/pdf/pages.ts` | `parsePageRanges` (L321-335: `1-3, 5, 8-`, negative, `last`/`end`, descending, `allowEmptyAll`), `copyPages`, `mergePdfs`, `splitPdf`, `extractPages`, `removePages`, `rotatePages`, `reorderPages`, `insertBlankPages` |
| `lib/pdf/annotate.ts` | `makeSanitizer`, `wrapText`, `renderTemplate`, `drawTextOverlay` — one generic primitive supporting placement (`diagonal-center`, `top|bottom × left|center|right`), angle, opacity, colour, size, margin, page selection and `{n}/{total}/{name}/{date}/{time}/{uuid}` tokens (L491-519, L609-635) |
| `lib/pdf/create.ts` | `pdfFromText` (title, wrapping, pagination) and `pdfFromImages` (L676-706) |
| `lib/pdf/security.ts` | MD5/RC4/AES helpers + `encryptPdf`, `decryptPdf` (L337-468). Pure byte/code logic; add unit tests with round-trips. |
| `lib/pdf/preview.ts` | **Browser-only** pdf.js loading + page thumbnail rendering, lazy/cached per document id. |

`parsePageRanges`, template rendering, zip, and security get dedicated unit tests — this is
the highest-risk ported logic.

### ADR-6 — Core tools vs composites (Docker analogy)

- **Layer 0 = services** (`lib/pdf/*`, `lib/utils/*`).
- **Layer 1 = core tools** (`lib/tools/impl/*`): small, single-responsibility, composable.
- **Layer 2 = built-in workflows** (`lib/tools/builtins/*`): graphs over Layer 1.
- **Layer 3 = user workflows**: graphs over Layers 1–3 (nested, versioned, publishable).

Concretely: ship one generic core primitive **`pdf.overlayText`** (built on
`lib/pdf/annotate.ts`), and implement **Text Watermark** and **Page Numbers** as
**built-in composite workflows** that feed presets into `pdf.overlayText` through
`io.input` nodes. This proves the composition model and directly answers "watermark can be
a product of an edit-pdf primitive". All other tools from the prototype remain core tools
(merge/split/rotate/etc. are genuine primitives).

### ADR-7 — Page-first PDF UX, driven by manifest hints

The generic runner renders a **visual page editor** instead of a plain "pages" text field
when a manifest declares:

```ts
ui?: {
  pagePicker?: {
    input: string;                 // binary input key, e.g. "pdf"
    param?: string;                // text param receiving ranges, e.g. "pages"
    mode: "include" | "exclude" | "reorder" | "rotate" | "split";
    splitParam?: { mode: string; ranges: string };  // for pdf.split custom ranges
  };
}
```

- `pdf.removePages` → `mode:"exclude"`, `param:"pages"`.
- `pdf.extractPages` → `mode:"include"`, `param:"pages"`.
- `pdf.reorder` → `mode:"reorder"` (writes `order`, offers Reverse toggle).
- `pdf.rotate` → `mode:"rotate"` (selection + 90/180/270 + per-page rotation badges).
- `pdf.split` → `mode:"split"` (custom range groups) with fallback to Every page / Every N.
- `pdf.overlayText`-based composites → `include` selection for `pages`.

The **range string stays the source of truth passed to the engine** (so workflows/cloud need
no UI state); the grid is a two-way editor of that string. Selection → ranges compression
(`[0,1,2,4] → "1-3, 5"`), and typing ranges → selection update. Keep an editable input with
"Select all / none / invert / odd / even" actions and per-page checkboxes.
The compression helper (`indicesToRanges`) and its inverse live in `lib/utils/ranges.ts`.

Components (all client, all reusable):
`PdfDropzone` (drag/drop + browse + from-library, multi support, validation, size display),
`PdfDocumentViewer` (owns pdf.js doc lifecycle), `PdfPageGrid` (responsive grid of
`PdfPageThumbnail`), `PdfPageThumbnail` (lazy canvas render, page number, rotation, select
state, drag handle), `PdfSelectionToolbar`, `PageRangeInput`, `FileChipList`.

**pdf.js rules (important):**
- Copy the worker once: `cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs`;
  set `GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"` inside a client-only module.
- Dynamically `await import("pdfjs-dist")` only in the browser (`typeof window !== "undefined"`),
  never at module top level of a server component tree.
- Always call `getDocument({ data: bytes.slice() })`: pdf.js **transfers/detaches** the
  buffer; passing the original `Uint8Array` corrupts later processing of the same value.
- Render thumbnails on demand with `IntersectionObserver`, width ≈ 168 CSS px,
  `devicePixelRatio` capped at 1.5; reuse one `PDFDocumentProxy` per file; `destroy()` the
  loading task/document and revoke object URLs on unmount.
- Show a shadcn `Skeleton` per page while rendering and a friendly error card for encrypted
  or corrupt files ( mentioning Unlock PDF).

### ADR-8 — Workflow editor on `@xyflow/react` (React Flow v12)

Do not reimplement pan/zoom/edge dragging by hand. Map our graph to React Flow:

- `WorkflowNode` (custom node component) renders header (icon, name, status, duration,
  delete), typed input `Handle`s (left) and output `Handle`s (right), param section using
  the **same** `ParamField` renderer as the runner (single source of truth), inline node
  results with download/copy, and a "workflow · open" affordance for composite nodes.
- Param ports are `Handle` ids `$<paramKey>`; linked params disable their input control and
  show a "linked" badge (prototype L1333-1337).
- Node ids/edge ids are our own (`uid()`); `position = {x, y}` persists straight into the
  graph. `onConnect` enforces `areTypesCompatible`, blocks self-loops and cycles, replaces
  existing edges into scalar inputs, allows many edges into list inputs.
- `Background` (dots, gap 20), `Controls`, `MiniMap` (optional, cheap), `Panel` for toolbar;
  `fitView` on load; "Tidy" uses the prototype's longest-path layering algorithm (L1453-1461)
  with measured node heights.
- `nodeTypes`/`edgeTypes` defined at module scope (React Flow perf requirement); heavy
  editor loaded via `next/dynamic` with `ssr: false` inside a client component.
- Keyboard: Cmd/Ctrl+S save, Delete/Backspace remove selection, Cmd/Ctrl+D duplicate node.
  Ignore key events originating from inputs/textareas/selects/contentEditable.
- Draft autosave (debounced 300 ms) to the drafts store; on reopen offer restore; unsaved
  badge; confirm on navigation away when dirty (`beforeunload` + explicit back button).
- Saving a **built-in** workflow clones it into "My workflows" (prototype L1473-1476).
- Version snapshots: keep last 15 (`lib/storage`), list + restore in a right-hand `Sheet`.

### ADR-9 — Theming (dark/light + accent presets)

- `next-themes` with `attribute="class"` handles light/dark/system.
- Accent presets (`indigo` default, `emerald`, `violet`, `rose`, `amber`) switch
  `data-accent` on `<html>`; variables are defined per preset in `globals.css`.
- All colours consumed through Tailwind token utilities: `bg-background`, `text-foreground`,
  `bg-card`, `border-border`, `bg-primary`, `text-primary-foreground`, `text-muted-foreground`,
  `bg-accent`, `bg-destructive`, `bg-success`, charts/port colours `bg-type-pdf` etc.
- Port-type colours (`pdf,image,file,text,number,boolean,json,any`) are tokens too:
  map in `lib/theme/port-colors.ts` → `{ pdf: "text-type-pdf bg-type-pdf/10 border-type-pdf/30", ... }`
  and a `PortBadge` component. No hex values in components.
- `suppressHydrationWarning` on `<html>` (required by next-themes).

### ADR-10 — i18n-ready (language switcher now, full localisation later)

Implement a small framework-free module, no heavy dependency:

- `lib/i18n/dictionaries/en.ts` (complete), `lib/i18n/dictionaries/hi.ts` (demonstration;
  fallback to `en` for missing keys).
- `I18nProvider` (client) stores locale in preferences; `useI18n()` returns
  `{ locale, setLocale, t(key, vars?) }` with `{var}` interpolation and nested dot keys.
- All **UI chrome strings** (nav, buttons, settings, empty states) go through `t()`.
  Tool names/descriptions stay English data for now; adding localised tool copy later means
  adding optional `nameKey/descriptionKey` to manifests — note this in the manifest type.
- `LanguageSwitcher` in the header and Settings. Locale `<html lang>` updated in an effect.
- Do **not** introduce `next-intl`/route-based locales in this pass.

### ADR-11 — Validation & import/export

- `zod` schemas in `lib/types.schema.ts` for `WorkflowGraph`, `StoredWorkflow`,
  `RunRecord`, `StoredFileMeta`, `WorkflowBundle`. Parse at every trust boundary:
  IndexedDB reads (lenient: on failure skip + log), import files (strict with user-facing
  errors).
- Export bundle: `{ format: "pipr.workflow", formatVersion: 1, exportedAt, workflow,
  dependencies: [...] }` with transitive non-builtin dependencies (L1136-1148), downloaded
  as `*.workflow.json`. Accept legacy `format: "pdfflow.workflow"` on import.
- Import rules: validate known node types; skip builtins; don't silently overwrite existing
  dependencies; on id conflict for the root workflow offer "Import as copy" (new id) —
  implement as "always import conflicting roots as a copy" + toast to keep UI simple.

### ADR-12 — Saved (starred) items

- `SavedRepository` stores `{ id, kind: "core" | "workflow", refId, createdAt }`.
- Star toggle on every `ToolCard`, `WorkflowCard`, tool page and workflow page.
- `/saved` page with tabs All / Tools / Workflows and empty state. Stars are local now;
  the same repository interface is backed by the remote driver later.

### ADR-13 — Community (local implementation, cloud-shaped API)

`/community` lists published workflows in card form (name, description, author "You",
version, node count, published date, port tags), search + "Install" (duplicates into My
workflows with fresh id) and "View graph" (read-only editor). Publishing happens from the
workflow page/editor (`publish`/`unpublish` → sets `publishedAt`, `visibility:"public"`).
Remote driver later swaps this to a real hub without touching UI. No comments/likes/auth in
this pass — note them as future fields, don't build them.

---

## 4. Data model

```ts
interface WorkflowNode { id: string; type: string; x: number; y: number; params: Record<string, unknown> }
interface WorkflowEdge { id: string; from: string; fromPort: string; to: string; toPort: string }
interface WorkflowGraph { nodes: WorkflowNode[]; edges: WorkflowEdge[] }
interface StoredWorkflow extends WorkflowGraph {
  id: string;                 // "bw-*" builtin | "wf<uid>" user
  name: string; desc: string; icon: string;
  builtin: boolean; version: number; createdAt: number; updatedAt: number;
  publishedAt?: number; visibility?: "private" | "public";
  history: WorkflowVersionSnap[];       // max 15, newest first
}
interface StoredFile { id: string; kind: "pdf"|"image"|"file"; name: string; mime: string;
  size: number; bytes: Uint8Array; createdAt: number; source: string; starred?: boolean }
interface RunRecord { id: string; at: number; title: string; toolId?: string; workflowId?: string;
  ok: boolean; ms: number; outputs: string[]; error?: string;
  nodeStats?: { nodeId: string; state: string; ms?: number; error?: string }[] }
interface Preferences { theme: "light"|"dark"|"system"; accent: AccentName; locale: Locale;
  autosaveOutputs: boolean; autoSaveDrafts: boolean }
```

- IndexedDB `pipr` v1, stores: `workflows` (keyPath `id`), `files` (`id`, index `createdAt`),
  `runs` (`id`, index `at`), `saved` (`id`), `kv` (`key` for drafts + misc).
- `localStorage` only for `pipr.preferences.v1` and tiny UI prefs (nav collapsed, palette
  query). Everything else lives in IndexedDB.
- Runs capped at 300 (prune oldest on insert); workflow versions capped at 15.
- All ids from `lib/utils/id.ts` (`crypto.randomUUID()` with fallback) — **call only in
  event handlers/effects, never during render** (breaks prerender + hydration).

---

## 5. Route map (no modals for primary flows)

| Route | Server page renders | Purpose |
| --- | --- | --- |
| `/` | `HomeDashboard` | Hero/quick actions, tool search, starred items, recent runs, recent workflows |
| `/tools` | `ToolsCatalog` | Search, category sidebar/chips, starred filter, grouped `ToolCard` grid (core + composites + user workflows) |
| `/tools/[toolId]` | `ToolRunPage` | Core tool run page: description, IO badges, star, generic runner, results, related tools, "use in editor" hint |
| `/workflows` | `WorkflowsPage` | My + built-in workflows; new/import; run/edit/duplicate/export/publish/delete |
| `/workflows/new` | `NewWorkflowPage` | Creates a draft record then `router.replace("/workflows/<id>/edit")` |
| `/workflows/[workflowId]` | `WorkflowDetailPage` | Overview: derived IO, versions, publish state, actions (Run/Edit/Export/Duplicate/Star) |
| `/workflows/[workflowId]/run` | `WorkflowRunPage` | Runner built from derived inputs; shows per-node timeline for the run |
| `/workflows/[workflowId]/edit` | `WorkflowEditorPage` | React Flow editor (built-ins open read-only with "Save as my copy") |
| `/saved` | `SavedPage` | Starred tools & workflows |
| `/files` | `FilesPage` | Library table/grid, upload, preview, download, reuse, delete, clear |
| `/history` | `HistoryPage` | Runs table, filters by status, clear |
| `/history/[runId]` | `RunDetailPage` | Timeline + outputs/errors + link back to tool/workflow |
| `/community` | `CommunityPage` | Published workflows via `CommunityDriver`, install/unpublish |
| `/settings` | `SettingsPage` | Theme, accent, language, autosave outputs, data-clear actions, capability mode badges |
| `/api/health` | route handler | `{ ok: true, mode: "local" }` — proves the API boundary used later by cloud |

Shared `app/layout.tsx`: fonts, `ThemeProvider`, `I18nProvider`, storage/workspace
provider, `TooltipProvider`, `AppHeader` (brand, nav, search shortcut, language, theme,
settings), `<main>` container, shadcn `Toaster`. Editor route uses a full-height shell
without the page max-width (route group `app/(workspace)/...` vs `app/(app)/...` if useful —
optional; simplest is conditional container classes inside the editor feature component).

Conventions:
- Every route's `page.tsx` is a **thin server component** (`export const metadata` where
  static; `export async function generateMetadata({ params }: PageProps<"...">)` only when
  needed) rendering one client feature component.
- Dynamic params are promises: `const { toolId } = await params;` — use the global
  `PageProps<'/tools/[toolId]'>` helper (Next 16). Decode the id (`decodeURIComponent`)
  because composite ids contain `wf:`.
- **Do not** export `dynamic`, `revalidate`, or `fetchCache` — `cacheComponents: true` is
  on and they error. Keep pages prerenderable: no `Date.now()`, `Math.random()`,
  `crypto.randomUUID()`, storage or `localStorage` access during render; all inside
  effects/handlers. Loading states come from client hooks (`undefined` until loaded).
- Avoid `useSearchParams` where possible (it forces a Suspense boundary). Use real routes +
  local state instead; if genuinely needed, wrap in `<Suspense>`.
- Use `next/link` for navigation and `useRouter` from `next/navigation` for actions.

---

## 6. Component inventory (reusable, shadcn-based)

Primitives to add with the CLI in phase 0 (one command, space-separated):
`button card badge input textarea select checkbox switch label tabs dialog sheet
dropdown-menu tooltip separator skeleton scroll-area table sonner slider alert progress
command popover radio-group toggle-group collapsible avatar`.
Add others later only if actually used.

Composed components (name → responsibility):

- `layout/AppHeader`, `layout/MainNav` (active state via `usePathname`), `layout/MobileNav`
  (`Sheet`), `layout/PageContainer` (`title, description, actions, children`),
  `layout/PageHeader`, `layout/EmptyState`, `layout/ThemeToggle`, `layout/AccentPicker`,
  `layout/LanguageSwitcher`, `layout/CommandPalette` (`cmdk` via shadcn `command`, Ctrl/Cmd+K
  → fuzzy tool/workflow search + navigation; optional in phase 9).
- `tools/ToolCard` (icon, name, kind badge, star, description, `PortBadge` list, href),
  `tools/ToolGrid`, `tools/ToolSearch`, `tools/CategoryNav`, `tools/ToolIoSummary`.
- `runner/ToolRunner` — orchestrates a whole run: `useToolDefinition(id)` → builds initial
  param state from defaults + remembered params (per tool id, excluding `secret` params) →
  validation → `getExecution().runTool()` → progress state → `OutputPanel`; saves outputs to
  Files when `autosaveOutputs`; appends a `RunRecord`; logs toasts via `sonner`.
- `runner/InputField` (dispatches on `PortType`): binary → `FileInput` (dropzone + library
  picker + ordered chips for lists), `text/json` → textarea, `number` → input, `boolean` →
  switch, optional badge + help text.
- `runner/ParamField` (dispatches on `ParamDef.type`: text, textarea, number, password,
  select, checkbox, color, slider) — **shared with editor nodes**.
- `runner/OutputPanel`, `runner/OutputFileRow` (open in new tab, download, save to Files,
  copy for text/json, "Download all as ZIP" for multiple binaries), `runner/RunStatusBar`.
- `pdf/*` as in ADR-7.
- `workflows/WorkflowCard`, `workflows/WorkflowActions`, `workflows/ImportWorkflowButton`,
  `workflows/VersionHistorySheet`, `workflows/PublishButton`.
- `editor/EditorShell`, `editor/NodePalette`, `editor/ToolNode`, `editor/EditorToolbar`,
  `editor/EditorRunPanel` (right `Sheet` or resizable side panel using the same `ToolRunner`
  internals; per-node status pushed into React Flow node `data`).
- `files/FileTable`, `files/FilePreviewDialog` (pdf/image preview; this dialog is fine —
  it is secondary UX), `history/RunTable`, `saved/*`, `community/*`, `settings/*`.

Component rules: function components, typed props, `"use client"` only where interactivity
or browser APIs require it, `cn()` for class composition, `lucide-react` icons via a central
`lib/icons.ts` mapping (manifest icons are strings — this keeps bundles small and design
consistent). Mobile responsive: catalog grids `sm:2 lg:3 xl:4`, editor palette becomes a
`Sheet` under `lg`.

---

## 7. Tool & workflow inventory to port

### 7.1 Core tools (`lib/tools/manifests/*` + `lib/tools/impl/*`)

Keep prototype behaviour, ids and defaults; fix corrupted keys; improve where noted.

| id | Name | Notable params / notes |
| --- | --- | --- |
| `io.input` / `io.output` | Workflow Input / Output | Hidden from the tools catalog, no param ports. Dynamic ports from params. Defaults/optional semantics per L536-556. |
| `pdf.merge` | Merge PDFs | `pdf[]`→`pdf`, `filename`. List order = source node Y order. |
| `pdf.split` | Split PDF | modes Every page / Every N pages / Custom ranges; outputs `pdf[]`; page picker hint. |
| `pdf.extractPages` | Extract Pages | `pages` range param; `allowEmptyAll:false`; error when empty. (prototype `pdf.extract`) |
| `pdf.removePages` | Remove Pages | Cannot remove all pages; visual exclude picker. |
| `pdf.rotate` | Rotate Pages | angle 90/180/270 additive; `pages` blank = all. |
| `pdf.reorder` | Reverse/Reorder Pages | `order` + `reverse`; fix `outpu:` typo. Support drag-reorder UI. |
| `pdf.insertBlank` | Insert Blank Pages | `after` (0/start/`last`) + `count`; size copied from neighbour page. |
| `pdf.overlayText` | Overlay Text (primitive) | Generic text drawing: text, size, color, opacity, angle, position, margin, pages, start, skipFirst; token support. Powers watermark & page numbers composites. |
| `pdf.lock` | Lock PDF | RC4-128 encryption, permissions print/copy/modify, `secret: true` password params, blank owner pw = random; requires open password. |
| `pdf.unlock` | Unlock PDF | RC4 + AES-128; friendly errors (AES-256 unsupported). |
| `pdf.metadata` | Set Metadata | title/author/subject/keywords; blanks unchanged; sets producer Pipr + modified date. |
| `pdf.info` | PDF Info | outputs `info: json`, `pages: number`; works with `ignoreEncryption` for encrypted files. |
| `pdf.flatten` | Flatten Form | try/catch around `form.flatten()`. |
| `pdf.optimize` | Optimize (re-pack) | object streams; keeps smaller result; outputs `pdf` + `saved` text summary. |
| `pdf.fromImages` | Images → PDF | pageSize Fit image/A4/A4 landscape/Letter, margin, filename; canvas conversion fallback for non-JPG/PNG = `runtime:"browser"`. |
| `pdf.fromText` | Text → PDF | title, body, fontSize, pageSize, filename; wrapping + pagination via `lib/pdf/create.ts`. |
| `gen.password` | Password Generator | length 4–128, upper/lower/digits/symbols; feeds `pdf.lock.$userPassword`. |
| `gen.uuid` | UUID v4 | — |
| `gen.id` | Random ID | prefix, length, charset select. |
| `gen.date` | Date / Time | format tokens YYYY MM DD HH mm ss. |
| `gen.number` | Random Number | min/max integer. |
| `text.template` | Text Template | inputs a,b,c,d any-optional; `{a.pages}` nested paths; `{date} {time} {uuid}`. |
| `text.replace` | Find & Replace | plain or regex (global). |
| `text.case` | Change Case / Slugify | upper/lower/title/slug. |
| `data.hash` | Hash / Checksum | SHA-256/SHA-1/SHA-512 of binary or text (`crypto.subtle`). |
| `json.get` | JSON Get Field | path with dots/brackets. |
| `json.build` | Build JSON | keys for a,b,c,d; binaries summarized `{name, bytes}`. |
| `file.rename` | Rename File | pattern with tokens; extension preserved; illegal chars sanitised. |
| `file.textFile` | Text → .txt File | — |
| `file.zip` | Zip Files | binaries + text (as .txt) → store-only zip via `lib/utils/zip.ts`. |
| `list.pick` | Pick From List | 1-based, negative from end; error when out of range. |
| `list.count` | Count Items | — |
| `const.text` / `const.number` | Constants | Hidden from catalog, no param ports; editor-only. |

### 7.2 Built-in composite workflows (`lib/tools/builtins/*`)

Port the 7 from the prototype (`bw-secure`, `bw-merge-number`, `bw-split-zip`, `bw-cover`,
`bw-report`, `bw-images`, `bw-cover-secure`) with corrected template strings (`Page {n} of
{total}`), correct node type ids after renames, and add 2 new ones demonstrating ADR-6:

- `bw-watermark` — Text Watermark: `io.input(pdf, text, opacity?, pages?)` →
  `pdf.overlayText` (position diagonal-center, angle 45, size 60, color `#e5484d`) → `io.output(pdf)`.
- `bw-page-numbers` — Page Numbers: `io.input(pdf, format="Page {n} of {total}", position)`
  → `pdf.overlayText` (size 10, margin 28, opacity 1, angle 0) → `io.output(pdf)`.

Built-ins are TS modules exporting a `StoredWorkflow` (`builtin: true`, `version: 1`). They
are merged into the registry at boot and are never written to IndexedDB (avoid staleness);
"Save as my copy" clones them.

**Do not add other new tools** beyond this list in the first pass. The architecture, not
tool count, is the deliverable.

---

## 8. Theme token spec (`app/globals.css`)

Only this file holds CSS (tokens + tailwind import + shadcn base). Start from the shadcn
Tailwind v4 scaffold and extend it:

```css
@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

:root {
  --background: ...; --foreground: ...; --card: ...; --card-foreground: ...;
  --popover: ...; --popover-foreground: ...; --primary: ...; --primary-foreground: ...;
  --secondary: ...; --secondary-foreground: ...; --muted: ...; --muted-foreground: ...;
  --accent: ...; --accent-foreground: ...; --destructive: ...; --destructive-foreground: ...;
  --success: ...; --warning: ...; --border: ...; --input: ...; --ring: ...;
  --radius: 0.625rem;
  --type-pdf: ...; --type-image: ...; --type-file: ...; --type-text: ...;
  --type-number: ...; --type-boolean: ...; --type-json: ...; --type-any: ...;
}
.dark { /* same tokens, dark values */ }
:root[data-accent="emerald"] { --primary: ...; --primary-foreground: ...; --ring: ...; --accent: ...; }
/* one block per preset, plus .dark overrides where needed */
@theme inline {
  --color-background: var(--background);  /* ...every token above... */
  --color-type-pdf: var(--type-pdf);      /* etc */
  --font-sans: var(--font-geist-sans); --font-mono: var(--font-geist-mono);
}
@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground; }
}
```

Use oklch values like the current shadcn default theme (keeps dark mode perceptually
correct). Port colours adapted from the prototype palette (L11-12) to light+dark pairs.

---

## 9. Execution plan (work in this order; check boxes as you go)

### Phase 0 — Foundation & tooling
- [ ] Read `pipr.html` sections listed in §1 and this whole plan.
- [ ] Install runtime deps: `bun add pdf-lib pdfjs-dist zod idb @xyflow/react next-themes lucide-react clsx tailwind-merge class-variance-authority sonner cmdk @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities` (dnd-kit is used for page/file reorder lists; React Flow handles node dragging).
- [ ] Install dev deps: `bun add -d vitest vite-tsconfig-paths`.
- [ ] Init shadcn (`bunx shadcn@latest init`, style new-york, CSS variables on, neutral base,
  alias `@/components`, `@/lib/utils`) then add the primitives listed in §6.
- [ ] Reconcile `globals.css` with §8 (keep shadcn tokens, add success/warning/type tokens +
  accent presets). Replace the dark-mode media query with class-based dark mode.
- [ ] `lib/config.ts`, `lib/types.ts`, `lib/types.schema.ts`, `lib/utils/*` (format bytes,
  id, download/open bytes, sleep, ranges, template, text, zip+CRC32, crypto md5/rc4 helpers).
- [ ] `cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs`; add
  `vitest.config.ts` (node env + `vite-tsconfig-paths`) and `"test": "vitest run"` script.
- [ ] Update `app/layout.tsx` (Pipr metadata, fonts, `suppressHydrationWarning`) and replace
  `app/page.tsx` scaffold content.
- **Done when:** build/lint/tsc pass; a dummy home page renders with themed shadcn buttons,
  dark toggle and accent switch; zip/range unit tests pass.

### Phase 1 — Storage, preferences, providers
- [ ] `lib/storage/types.ts` + `local/` (IndexedDB via idb) + `remote/` stubs + `getStorage()`.
- [ ] `lib/storage/local/db.ts` (openDB + upgrade + indexes) and repositories
  (`workflows`, `files`, `runs`, `saved`, `kv`), pruning helpers.
- [ ] `lib/hooks/useLocalStorage.ts`, `usePreferences.tsx` (React context), `useWorkflows`,
  `useFiles`, `useRuns`, `useSaved` (load-on-mount, expose `ready`, optimistic mutations,
  revalidate after writes).
- [ ] `lib/i18n/*` with en/hi dictionaries + provider; `lib/theme/*` + providers wiring in
  `app/layout.tsx`; `components/providers/AppProviders.tsx`.
- **Done when:** a settings page can persist theme/accent/locale/preferences across reloads;
  repos round-trip a workflow and a `Uint8Array` file in the browser; tests cover pruning.

### Phase 2 — PDF services + engine + unit tests
- [ ] Implement `lib/pdf/document.ts`, `pages.ts`, `annotate.ts`, `create.ts`, `security.ts`.
- [ ] Implement `lib/engine/*` exactly per ADR-4 (values, compatibility, ports, graph,
  execute, runTool).
- [ ] Vitest suites: page ranges (all syntaxes + errors), template tokens, text wrap/sanitize
  smoke, md5/rc4 known vectors, encrypt→decrypt round-trip incl. wrong password,
  merge/split/extract/remove/rotate/reorder page counts using generated pdf-lib fixtures,
  engine topo order/list gathering/param coercion/cycle detection/nested workflow recursion
  guard, zip magic bytes + CRC.
- **Done when:** `bun run test` green with no DOM required for shared modules.

### Phase 3 — Tool registry, core tools, built-in composites
- [ ] `lib/tools/types.ts`, `categories.ts`, `registry.ts`, `manifests/*`, `impl/*` for all
  §7.1 tools; lazy `load()` dynamic imports; central `lib/icons.ts`.
- [ ] `lib/tools/builtins/*` 9 graphs (7 ported + watermark + page numbers) + graph-derived
  manifest generation (IO ports from io nodes, output type inference with depth cap).
- [ ] `lib/execution/*` local driver + event types (`node-status`, `done`, `error`).
- [ ] Registry tests: every manifest id unique, every impl resolves, every built-in graph
  passes `validateWorkflow`, every composite output type resolves.
- **Done when:** a script/test can execute `bw-secure` and `bw-cover-secure` end-to-end in
  Node and produce a locked, watermarked PDF plus password; build shows no static import of
  all impls in the client entry (lazy).

### Phase 4 — App shell + catalog + saved
- [ ] Header/nav/mobile nav/theme & accent & language switchers, `PageContainer`,
  `EmptyState`, `Toaster`.
- [ ] `/` dashboard, `/tools` catalog (search + category + star filter), `ToolCard` etc.,
  `/saved`, `app/api/health/route.ts`.
- **Done when:** navigation works with real URLs, active states, responsive layout, all
  chrome strings through `t()`, no modal navigation.

### Phase 5 — Generic runner + tool pages + files & history
- [ ] `runner/*`, `/tools/[toolId]`, `/workflows/[workflowId]/run` (core + composite paths
  through the same `ToolRunner`), remembered non-secret params, output panel (open/download/
  copy/zip), autosave to Files, run logging.
- [ ] `/files`, `/history`, `/history/[runId]`, file preview dialog, reuse-from-library in
  file inputs.
- **Done when:** merge, split, lock/unlock, text→pdf, password generator, zip, and any
  built-in composite run end-to-end from their own URLs; reloads preserve state; history and
  Files reflect runs; errors render as inline alerts, not crashes.

### Phase 6 — PDF visual page editor
- [ ] `pdf/*` components + pdf.js preview service per ADR-7 (worker, lazy render, cleanup).
- [ ] Manifest `ui.pagePicker` wiring for remove/extract/rotate/reorder/split/overlay-based
  composites; selection ⇄ range-string sync; rotate/reorder via `@dnd-kit/sortable`; odd/
  even/invert/all/none shortcuts; editable range input retained.
- [ ] Multi-file `PdfDropzone` for merge and images→pdf with ordered chips.
- **Done when:** user uploads a multi-page PDF, sees real thumbnails, clicks pages (or
  drags to reorder) and gets a correctly processed file; range text stays in sync both ways;
  switching tools/unmounting releases pdf.js resources (no detached-buffer errors).

### Phase 7 — Workflow management
- [ ] `/workflows`, `/workflows/new`, detail page, duplicate/delete/export/import (zod,
  dependency bundle, conflict-as-copy), star, publish/unpublish, version history sheet.
- [ ] `/community` with local driver + install.
- **Done when:** imported bundles (incl. nested dependencies) run; publish → appears in
  community → install creates an independent copy; built-ins remain immutable.

### Phase 8 — Editor
- [ ] Dynamic `ssr:false` editor, palette (search/collapse/drag + click-to-add), custom
  `ToolNode` with typed handles + param ports, connection rules, deletion, duplicate,
  auto-layout, fit view, minimap/controls, keyboard shortcuts.
- [ ] Save/versioning/draft restore/dirty guard, built-in read-only + save-as-copy,
  per-node live status/results via `getExecution().runWorkflow` events, run side panel using
  the shared runner input components.
- **Done when:** user can rebuild `bw-secure` manually from the palette, run it with a PDF,
  see per-node timing/results, save, reload, restore versions, and nest it inside another
  workflow (self-nesting and dependency cycles rejected).

### Phase 9 — Polish, settings, docs, verification
- [ ] Settings page complete, data clearing, capability badges, optional Cmd+K palette,
  toasts/empty/loading/error states everywhere, accessibility pass (labels, focus rings,
  keyboard select in the page grid), mobile checks.
- [ ] `README.md`: architecture diagram (Layers 0–3 + drivers), how to add a tool/theme/
  language, local→cloud migration checklist, scripts.
- [ ] Final `bun run lint && bunx tsc --noEmit && bun run test && bun run build`; manual
  smoke of all routes incl. a production build (`bun run start`).

---

## 10. Cloud migration contract (why this design is enough)

Only these change when moving online — no component rewrites:

1. `.env`: `NEXT_PUBLIC_PIPR_STORAGE=remote`, `..._EXECUTION=remote`, `..._COMMUNITY=remote`.
2. Implement `lib/storage/remote/*` against REST/Server Actions (routes already isolated:
   `/api/files`, `/api/workflows`, `/api/runs`, `/api/saved` to be added then).
3. Implement `RemoteExecutionDriver` → `POST /api/execute` with serialised values (binary as
   multipart/base64 or pre-signed upload URLs). Shared-runtime tools already avoid DOM APIs.
   Browser-only tools keep executing locally and can stay on the local driver per tool.
4. Implement `RemoteCommunityDriver` (auth, publish moderation, likes/comments as new fields).
5. Add auth in `app/layout.tsx`/proxy — the storage/community drivers are the only data
   boundary, so ownership rules belong there.

Non-negotiables to preserve this: no direct IndexedDB/localStorage/fetch in components; no
DOM usage inside `shared` tools; all graph values JSON/byte based; ids stable strings.

---

## 11. Guardrails for the worker (read before coding)

- **Next 16.4.6**: `params`/`searchParams` are async; `PageProps`/`LayoutProps` global
  helpers exist; `cacheComponents` forbids route segment cache configs and render-time
  non-determinism; `next dev` regenerates this block — don't fight it.
- Every interactive component needs `"use client"` at the top; pages stay server components.
- Never render bytes/UUIDs/dates during SSR render paths; derive them in effects/handlers.
- `Uint8Array` survives IndexedDB structured clone, but **not** JSON serialisation —
  `RunRecord.outputs` store *summaries*, files store bytes, exports never include bytes.
- pdf.js: worker path from `public/`, `bytes.slice()` before `getDocument`, destroy on
  unmount, lazy import only in the browser.
- Don't import `pdfjs-dist` or the editor from a server component graph; use dynamic import.
- Tailwind v4: no `tailwind.config.js`; tokens only via `@theme inline`. No inline `style`
  for colours, no CSS modules, no styled-jsx. (Exception: React Flow needs numeric
  positioning internally — that's library territory, and canvas thumbnail `width/height`
  attributes are fine.)
- shadcn components in `components/ui` are vendor files: compose, don't rewrite their API.
- Keep functions small and typed; no `any` unless an isolated cast with a comment. Prefer
  `unknown` + narrowing at boundaries.
- No dummy/placeholder features presented as working. Remote drivers must be explicit stubs
  throwing clear errors and are never selected by default.
- No `git commit`/push or history mutation unless the owner explicitly asks.
- Scope discipline: don't add OCR, AI tools, real backend, auth, extra tests frameworks, or
  a monorepo. Don't chase tool count; 30 core + 9 composites is the target.

---

## 12. Definition of done (first release)

- [ ] All §5 routes exist, are directly linkable and refresh-safe; zero modal-based tools.
- [ ] Every §7 tool/composite works in the browser from its own route; editor round-trips
  nested workflows; per-node status visible.
- [ ] PDF page grid with real thumbnails drives page-based tools.
- [ ] Star/saved, files library, run history, import/export, publish/community(local),
  versions, drafts all persist across reloads.
- [ ] Light/dark + ≥4 accent presets + 2 locales demonstrably switch without reload.
- [ ] Adding a brand-new tool requires only: manifest, impl, barrel line (verified by adding
  one sample tool in a scratch branch/test then removing or keeping it documented).
- [ ] `lint`, `tsc`, `vitest`, `next build` all pass; no console errors in normal flows.
- [ ] README documents architecture and the cloud migration steps in §10.

---

## 13. Quick reference: adding things later

**New core tool**
1. `lib/tools/manifests/<category>.<name>.ts` (ports, params, `ui` hints, runtime, lazy load).
2. `lib/tools/impl/<category>.<name>.ts` exporting `run(inputs, params, ctx)` — put real
   logic in `lib/pdf/*`/`lib/utils/*` if reusable.
3. Register in `lib/tools/manifests/index.ts`; add keywords for search.
4. Add a Vitest case. Done — catalog, runner, editor palette, and community pick it up.

**New composite tool** = create a workflow in the editor, or add a `builtins/*.ts` graph.
**New theme** = one `:root[data-accent="..."]` block + entry in `lib/theme/accents.ts`.
**New language** = `lib/i18n/dictionaries/<locale>.ts` + entry in `lib/i18n/locales.ts`.
**New storage/execution backend** = implement the driver interface; flip the env flag.
