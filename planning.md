# Pipr — Workflow Overhaul Plan (`planning.md`)

> **This is the working task list for the next sessions.** It was written after a big
> requirements session (Dec 2026) and replaces the chat context. Read it top to
> bottom, execute tasks **one by one, carefully**, and tick the checkbox when a
> task is fully green (`bun run typecheck && bun run test && bun run build`).
> `PLAN.md` remains the product spec; this file is the *active* engineering plan.
>
> Note: the user pasted 3 screenshots this session that could not be read (clipboard
> images unsupported). Their content was inferred from the user's text. If a
> detail seems off, ask the user instead of guessing.

---

## 0. Ground rules

- One task at a time, "with love, don't hurry". Finish + verify before the next.
- After every task: `bun run typecheck && bun run test && bun run build` must pass.
- Prefer focused edits over rewrites; keep the codebase's existing style.
- Priority order: **real working workflows > editor UX > visual polish**.
- User hates: dead/filler UI text, raw internal types shown to users (`pdf[]`),
  "shadcn slop" minimalism, nested box-in-box panels.

---

## 1. Already done this session — do NOT redo

### Editor (`components/editor/WorkflowEditor.tsx`) — rewritten
- **React Flow `Handle` components now render on every port row.** This was the
  root cause of the user's screenshot bugs: previously *zero* Handles existed, so
  edges attached to node centers (looked disconnected — e.g. "password generator
  not connected to Lock PDF" on `/workflows/bw-secure`), and drag-to-connect was
  literally impossible. **The graph data itself was always correct**
  (`edge e2: pw.text → lock.$userPassword` exists in `lib/tools/builtins/index.ts`).
- Keyboard shortcuts: `⌘Z`/`Ctrl+Z` undo, `⇧⌘Z`/`Ctrl+Y` redo, `Delete`/`Backspace`
  removes selected nodes **and edges**, `⌘S` save, `⌘D` duplicate, `Esc` deselect.
  Undo/redo toolbar buttons + a hint line bottom-left of the canvas.
- Undo/redo history stacks (`historyRef`), capped 60, coalesced param typing
  (800 ms same-tag), one snapshot per node-drag.
- Connection validation: `connectionError()` returns friendly text
  (`PDF can't feed Text`), invalid connections rejected with a toast, self-loops
  blocked, **one edge per input port** (new edge replaces the old one).
- **Version snapshots**: every save pushes `{version, createdAt, name, graph}` into
  `StoredWorkflow.history` (capped 20); a History popover in the toolbar restores
  any version (restores are themselves undoable).
- "Use in workflow" seeding fixed: connects `io.input` → the tool's *first
  required* input port (was hardcoded `"$pdf"` even for text tools).
- Palette (`components/editor/WorkflowPalette.tsx`) now uses `listAllManifests()`
  and shows a **Basics** group (io.input/output, const.text/number/boolean,
  math.calculate, object.remap) + tool categories + Workflows. Before this, the
  palette used `listManifests()` which **filters hidden primitives** — so io/const
  nodes never appeared at all.

### New nodes
- **`math.calculate`** — hidden primitive; safe expression evaluator
  (`lib/utils/math.ts`, recursive descent, NO eval): `+ - * / % ^`, parentheses,
  unary minus, `min max round floor ceil abs sqrt pow`, inputs `a–f`, coerces
  numeric strings. Tests: `tests/tools/math.test.ts` (15).
- **`object.remap`** — hidden primitive; renames JSON keys (`oldName = newName`,
  also `->` and `:` separators), wraps a single value under a new name so
  `{{placeholders}}` can reference renamed upstream outputs. Tests:
  `tests/tools/remap.test.ts`.
- `text.template` and `json.build` expanded from 4 to **6 inputs** (`a–f`).
- `pdf.preview` marked `hidden: true` (editor-only passthrough node).

### Tool test suite (`tests/tools/*`)
- `tests/helpers/pdf.ts` — builds in-memory PDFs where page *i* has width
  `300 + i`, so page order/count is verifiable without text extraction.
- `tests/helpers/impl.ts` — typed `runImpl()` helper for calling tool impls.
- Suites: `pdf` (24 tests: merge/split modes/extract/remove/rotate/reorder/
  insertBlank/metadata/info/fromText/lock+unlock roundtrip/overlay/flatten/
  optimize), `text`, `files`, `generators`, `html`, `io`, `math`, `remap`,
  updated `registry` (asserts primitives are hidden from the public list).
- Categories: added `math` to `ToolCategory` + `CATEGORIES` (`lib/tools/types.ts`,
  `lib/tools/categories.ts`); catalog chips hide empty categories
  (`components/tools/ToolsCatalog.tsx`).
- `ParamDef.rows` added (`lib/types.ts`) — textareas can declare their height;
  html manifests use it.

---

## 2. Task 0 — Verify the current state (DO THIS FIRST)

The session ended mid-flight while fixing test-helper types. Verify:

- [x] `bun run typecheck` — last known edits: `tests/helpers/impl.ts` returns
      `any` (with eslint-disable), `tests/tools/io.test.ts` import fix,
      `tests/tools/pdf.test.ts` restored its `PDFDocument` import,
      `tests/tools/generators.test.ts` rewritten to the new `run` helper.
- [x] `bun run test` — 144 tests green.
- [x] `bun run build` — green.
- [x] Dev-server smoke (`bun run dev`, port 3000/3001/3002):
  - `/workflows/bw-secure` — the **password generator → Lock PDF edge must now
    visually connect** to the `$userPassword` handle below the `pdf` input.
    (**Fixed this session:** `ToolNode` used `resolvePorts(manifest.inputs)` and
    never rendered `$param` ports — edges targeting them could not attach.
    It now uses `portsForNode()`, which appends the per-param ports.)
  - `/workflows/bw-secure/edit` — drag from any output dot to a compatible input
    dot; invalid drops toast an error; Delete removes nodes; ⌘Z restores.
  - `/workflows/new/edit` — Basics group in palette; add math.calculate and
    object.remap.
- [x] `bun run lint` — 0 errors, 11 benign unused-var warnings.

---

## 3. Task 1 — Editor: "Run with inputs" test panel

**Problem:** clicking **Run** in the editor passes `""` for every `io.input`
(`runEditor()` in `WorkflowEditor.tsx`), so a PDF-based workflow can never be
tested there. The user said: *"when I click run I don't even see option to
upload pdf on the node so I can test it right there"*.

**Build:**
- [x] In the editor, Run opens a **Test panel** (right sidebar slot or a
      bottom-docked sheet) that renders the workflow's derived inputs
      (reuse `deriveWorkflowPorts()` + `components/runner/InputField.tsx`,
      including `FileInput` uploads and page pickers).
      **Done:** right sidebar is now tabbed — *Inspector* / *Test run*.
      Clicking Run (or the tab) shows the test panel with the derived inputs;
      selecting a node switches back to Inspector.
- [x] The panel holds values in component state only (never autosaved), with a
      **Clear** button; a "Fill defaults" button applies io.input defaults.
- [x] `runEditor()` executes `executeGraph(graph, testInputs, …)` with those
      values; results render in the same panel via
      `OutputPanel`/`LiveHtmlPreview` (reuse from `components/runner/OutputPanel.tsx`).
      **Note:** `valueMatchesPort()`/`coerceDefaultValue()` now live in
      `lib/utils/ports.ts` (shared with the runner).
- [x] Keep the existing ms-timing toast/status chip.

---

## 4. Task 2 — Node settings UX in the editor (params on the node)

**User's decision (they liked the overlay-text "many dots" node):** keep
**per-param ports (dots)**; constants live on the node via the inspector; wire a
dot only when a value should be dynamic. No "single variables blob" input.

**Build:**
- [x] Inspector (`NodeInspector`) groups params, with a per-node collapse state
      (default **open**); keep it compact (the condensed header style from the
      runners, not box-in-box).
      **Done:** `ParamDef.group` (`lib/types.ts`); params without a group fall
      under "Options"; `pdf.overlayText` and `pdf.lock` now declare groups.
- [x] `ParamEditor` gets a `password` branch: render `type="password"` masked
      inputs (params already carry `secret: true` via `password()` in
      `lib/tools/manifests/helpers.ts`).
- [x] Port rows on the node: visually mark **wired** ports (e.g. filled dot /
      accent ring) so users see which params are driven by connections vs
      constants. **Done:** `ToolNode` reads edges via `useEdges()`; wired
      handles are primary-filled with a ring, param ports use a dashed border.
- [ ] Nice-to-have: right-click node context menu (Duplicate / Delete) — only if
      cheap with Base UI menu. **Skipped** (shortcuts/toolbar cover it).

---

## 5. Task 3 — Secrets system (local, browser-only)

**User's idea:** a password-type node/field for API keys, hidden from the public
tools list; secrets live in the user's browser ("mention that it's stored local
so user can trust"); when someone opens a workflow that needs a secret, they're
prompted to provide it.

**Build:**
- [x] **`io.secret` node** (hidden primitive, category `io`): params
      `name` (key, e.g. `geminiKey`), `label`, `help`. Output port `value: text`.
      At run time it reads from the local secret store; if unset, it throws a
      friendly "This workflow needs the secret “geminiKey” — set it in Settings
      or in the run panel. It's stored only in this browser."
- [x] **Secret store + provider**: `lib/hooks/useSecrets.tsx` with
      `SecretProvider` in `components/providers/AppProviders.tsx`. Storage:
      localStorage (`pipr.secrets.v1`) keyed by name; NEVER serialize secret
      values into `StoredWorkflow` JSON (only names flow through graphs).
      **Also:** `lib/secrets.ts` (SSR/test-safe store) + `io.secret` impl.
- [x] **Run-page UX** (`WorkflowRunner`): if the workflow contains `io.secret`
      nodes, render a "Secrets" panel above inputs listing each required name
      with set/unset state, masked input + Save, and the trust line:
      *"Stored only in this browser (localStorage) — never uploaded, never saved
      inside the workflow file."* (`components/runner/SecretsPanel.tsx`; also
      shown in the editor test panel.)
- [x] **Settings page**: a "Secrets" section (list/add/remove/clear).
      (`components/settings/SecretsSettings.tsx`)
- [x] **Fix secret leakage in drafts**: `WorkflowRunner` currently persists
      `nodeOverrides` (including secret params) to localStorage — strip params
      whose manifest declares `secret: true` (ToolRunner already does this for
      its drafts). **Done:** `stripSecretOverrides()` on both load and save.
- [x] Tests: `tests/tools/secrets.test.ts` — set/get/clear, missing-secret error
      message, no secret values inside serialized workflows. (8 tests)

---

## 6. Task 4 — HTTP Request node (`api.request`)

**User's goal:** API-based workflows (Gemini, background-removal, anything).
Inputs from input nodes/consts; API key from `io.secret`; pick what part of the
response becomes output (also grab things like `usage.total_tokens`).

**Build:**
- [x] Manifest `api.request` (hidden primitive, category `text`):
      - params: method (select GET/POST/PUT/PATCH/DELETE), url (text),
        headers (textarea, `Key: value` lines), body (textarea, sent as-is for
        non-GET), timeoutMs (number, default 20000).
      - inputs: `a–f` optional (any) — interpolated into url/body/headers via
        existing `{a}` template syntax (`renderTemplate`).
      - outputs: `json` (parsed response, or `null` on non-JSON), `status`
        (number), `text` (raw text). Wire a Secret node into `a` and write
        `Authorization: Bearer {a}` (or `x-api-key: {a}`) in the headers.
- [x] Impl `lib/tools/impl/api.ts`: `fetch` with timeout + readable errors
      (network fail, non-2xx with body excerpt). No proxy; CORS limits are in
      the error message and help text. Auto `Content-Type: application/json`
      for JSON-looking bodies.
- [x] **Output picking**: no new UI — compose with existing nodes: `json.get`
      (`choices[0].message.content`, `usage.total_tokens`) + `json.build` +
      `math.calculate`. Added to Basics palette.
- [x] Tests: `tests/tools/api.test.ts` with a mocked `global.fetch`
      (success JSON, non-JSON, non-2xx, network reject, timeout, `{a}`
      interpolation, header injection, body rules, malformed headers).
      (20 files / 163 tests green)

---

## 7. Task 5 — Convert nodes for API ↔ files

- [x] **`convert.base64ToFile`** (hidden primitive): input `text` (base64),
      params `mime` (text, default `application/pdf`), `filename`; output type
      inferred from MIME (`pdf` / `image` / `file`) so PDF base64 flows straight
      into PDF tools. Decodes data-URL prefixes, ignores whitespace, falls back
      to a sensible filename.
- [x] **`convert.fileToBase64`**: input `file`, output `text` (base64, optional
      `dataUrl` checkbox param for `data:<mime>;base64,…`). Falls back to
      `application/octet-stream` for files without a MIME.
- [x] Tests in `tests/tools/convert.test.ts` (roundtrip file → base64 → file,
      data-URL prefix handling, malformed base64, missing file input, MIME
      inference). (21 files / 175 tests green)

---

## 8. Task 6 — Runner "advanced parameters" honesty + grouping

**Problem:** `WorkflowRunner` renders an "Advanced node parameters" editor, but
the overrides it collects are **never passed to execution** (see the
`void nodeOverrides;` comment in `run()`) — editing them lies to the user. Also
the section dumps every param of every node as flat `NODE · KEY` micro-fields
(the user's "why are we passing so many input in advanced?" screenshot).

**Build:**
- [x] Wire overrides into execution: extend `executeGraph` (lib/engine/execute.ts)
      to accept `nodeParamOverrides?: Record<nodeId, Record<string, ParamValue>>`
      merged over each node's stored params (validate against manifests), then
      pass them from `WorkflowRunner.run()` and the editor's test-run.
- [x] Group the advanced section per node with the node's friendly name header
      (e.g. "Overlay Text"), micro-labels inside; collapse per node; default
      collapsed except nodes with wired-only differences. **Done:** new
      `components/runner/AdvancedPanel.tsx` — each editable node becomes a tinted
      sub-card (six-colour hash palette), grouped by `ParamDef.group`; secret
      params are still rendered (so `pdf.unlock` password can be entered) but
      `stripSecretOverrides()` keeps them out of localStorage drafts.
- [x] Keep excluding params that are wired by `$param` edges (already via
      `wiredParams`), and mask secret params.
- [ ] Verify end-to-end on `/workflows/bw-secure`: change overlay text via the
      panel → Run → output PDF reflects it. (blocked on Task 6 wire-override)

---

## 9. Task 7 — Built-in API example workflow (`bw-gemini-summary`)

- [x] Graph: `io.input` (pdf) → `pdf.info`/text extract? Keep it simple:
      text input → `api.request` (Gemini `generateContent`, `Authorization:
      Bearer {key}` from `io.secret geminiKey`) → `json.get`
      (`candidates[0].content.parts[0].text`) → output `summary` (text),
      plus `json.get usage.total_tokens` → output `tokensUsed` (number).
- [x] The workflow page must render the Secrets panel (Task 3) so anyone opening
      it sees the key requirement + trust line.
- [x] Use env-free, user-supplied key only; no default URL keys.
- [x] **Done:** `bw-ai-gemini` ("AI Story (Gemini) → PDF") — inputs
  `apiKey` (required, masked), `baseUrl` (default
  `https://generativelanguage.googleapis.com`), `model`
  (default `gemini-2.0-flash`), `prompt` (required); constants
  `temperature = 0.2`, `maxTokens = 100`, `system` = dramatic-story-teller
  prompt that asks for JSON `{title, content}`. The body is built with
  `text.template` (literal JSON with `{a}..{d}` placeholders, safe under the
  brace-aware regex in `renderTemplate`), the URL via another `text.template`,
  then `api.request` POSTs, `json.get` extracts `candidates[0].content.parts[0].text`,
  and two more `json.get` calls split out `title` / `content`; final
  `text.template` + `pdf.fromText` renders the PDF. Outputs: `pdf`, `title`.
  Tests: `tests/tools/ai-gemini.test.ts` (4 tests).

---

## 10. Task 8 — Docs + final sweep

- [ ] Update `PLAN.md` phase status; add a short "Workflow nodes" section to the
      README-ish docs if present.
- [ ] Full pass: typecheck, test, build, lint, dev smoke of every route
      (`/`, `/tools`, `/tools/pdf.merge`, `/workflows`, `/workflows/bw-secure`,
      `/workflows/bw-invoice`, `/workflows/bw-secure/edit`, `/workflows/new/edit`,
      `/settings`, `/files`, `/history`, `/saved`, `/community`).
- [ ] Confirm zero ERRORs in `.next/dev/logs/next-development.log` after clicking
      through (hydration errors must stay fixed — `Icon` SSR guard was removed,
      saved-badge is mount-gated, `suppressHydrationWarning` on `<body>`).

---

## 10b. Task 9 — PDF Editor (`/pdf-editor`, visual page organizer + annotate)

- [x] Core logic in `lib/pdf-editor/`: types, geometry (rotation-aware display ↔
      unrotated pt math), ops (rotate/duplicate/delete/move/reverse/blank/extract,
      selection-aware, annotation cloning), export builder (pdf-lib: copy pages in
      order with rotation, draw annotations, inline watermark, blank pages).
- [x] Node-safe tests under `tests/pdf-editor/` for geometry + ops + export.
- [x] Client rendering `lib/pdf-editor/render.ts`: cached pdf.js doc proxies,
      render-queue for thumbnails, renderPageToCanvas for the annotate view.
- [x] `components/pdf-editor/`: PdfEditorApp shell (undo/redo cap 60, shortcuts,
      beforeunload guard), OrganizeView (drag reorder, multi-select), PageThumb,
      AnnotateView (SVG overlay: pen, highlighter, text, line, arrow, rect,
      ellipse, image, eraser, select/move/resize), SignaturePad dialog, right
      panels (page ops, watermark, documents), warm pipr flat styling, status bar
      ("Runs in this browser · nothing uploaded").
- [x] Route `/pdf-editor` (+ metadata), AppShell fullscreen rule, sidebar entry
      atop the PDF group, catalog card atop the PDF category.
- [ ] Optional polish after user feedback (zoom controls, arrow-key nudge,
      per-page undo labels).

Rationale: bespoke interactive surface, not a manifest tool — organizer +
annotation is one usable flow (merge/reorder/rotate/delete/watermark/sign are
all covered by the same page). Coordinates are normalized in the page's
unrotated space so later page rotations keep annotations WYSIWYG; export draws
text/images with rotate(-R) so they land horizontally in the rotated view.

---

## 11. Open decisions — resolved (rationale for future reference)

| Question | Decision | Why |
|---|---|---|
| Param inputs as dots vs a "variables" blob? | **Dots (per-param ports)** + constants in the inspector | User liked overlay-text as a full "pdf editor node"; engine already resolves `$param` edges; unwired params keep their configured constant |
| Secret as node vs advanced password field? | **Both**: `io.secret` node declares a named secret; `secret: true` params render masked in inspector/run UI | Workflows stay shareable (names only); values live in the browser |
| Where do secrets live? | localStorage via `SecretProvider`, surfaced in Settings + run panel, with trust copy | Local-first promise; never serialized into workflow JSON |
| API response → output? | Raw `json`/`text`/`status` outputs + `json.get` for field picking (incl. `usage.total_tokens` via number math) | Composable with existing nodes; no custom mapping UI to build yet |
| API PDF (base64) into PDF tools? | `convert.base64ToFile` node | BinaryValue pipeline compatibility |
| Editor run testing? | Test-run panel with real input fields (files included), memory-only | User explicitly asked to upload a PDF and run right in the editor |
| Palette taxonomy? | **Basics** (hidden primitives) / tool categories / **Workflows** — done this session | Matches "nodes vs tools vs workflows" mental model |

---

## 12. Key file map (quick orientation)

| Concern | Path |
|---|---|
| Editor shell, shortcuts, undo, versions | `components/editor/WorkflowEditor.tsx` |
| Palette (Basics/Tools/Workflows) | `components/editor/WorkflowPalette.tsx` |
| Workflow run page UI | `components/runner/WorkflowRunner.tsx` (+ `/app/workflows/[workflowId]/page.tsx`) |
| Tool run page UI | `components/runner/ToolRunner.tsx` |
| Input/param/output components | `components/runner/{InputField,ParamField,OutputPanel,FileInput}.tsx` |
| Graph executor | `lib/engine/execute.ts` (`executeGraph`) |
| Port resolution (`$param` ports) | `lib/engine/ports.ts` (`portsForNode`) |
| Type compatibility | `lib/engine/compatibility.ts` |
| Manifests barrel | `lib/tools/manifests/index.ts` (add new categories here) |
| Manifest helpers (incl. `password()` with `secret: true`) | `lib/tools/manifests/helpers.ts` |
| Built-in workflows | `lib/tools/builtins/index.ts` |
| Registry / hidden-primitive filter | `lib/tools/registry.ts` (`listManifests` hides `hidden`) |
| Math evaluator | `lib/utils/math.ts` |
| Remap impl | `lib/tools/impl/remap.ts` |
| Test fixtures | `tests/helpers/{pdf,impl}.ts` |

### Gotchas learned the hard way
- `@xyflow/react` v13: connections only work on rendered `Handle` components —
  never remove them from `ToolNode`/`PortRow`.
- shadcn here is **Base UI (base-nova)**, not Radix: no `asChild`; use
  `render` props or `LinkButton`; triggers must not wrap `<Button>` inside
  `<button>`.
- Next 16 + `cacheComponents`: async `params`; no `export const dynamic/...`;
  client components reading URL state must sit inside `<Suspense>`.
- `pdf.js` needs `bytes.slice()` before `getDocument` (it detaches buffers);
  cleanup must feature-check `doc.destroy` (it's `cleanupPdf` in
  `lib/pdf/thumbnails.ts`).
- `Icon` in `lib/icons.tsx` must NOT return null on the server (hydration crash);
  anything that differs server/client (saved counts) must be mount-gated.
- `localStorage` keys: `pipr.tool.params.<id>`, `pipr.workflow.values.<id>`,
  `pipr.workflow.overrides.<id>` — the overrides one currently persists secrets
  (fix in Task 3).
- Pass non-serializable manifests to client components via
  `toClientManifest()` (`lib/tools/display.ts`) — never pass `load` functions.
- `/workflows` server component only sees built-ins (`builtinMap`) because
  `userMap` is populated client-side. New `components/workflows/UserWorkflowsList.tsx`
  reads IndexedDB on mount and registers; `DeferredWorkflowPage` handles
  navigation to user-saved workflow URLs that the server can't resolve.
- `stripSecretOverrides` keeps secret params (e.g. unlock password) editable
  in `AdvancedPanel` while preventing them from being written to drafts.
- Generic ops (json, list, text, date, code) live in their own category files
  (`lib/tools/manifests/{json,list,textOps,date,code}.ts`). All hidden
  primitives — surfaced only through the Basics palette. Browser fetch via
  `api.request` blocks on CORS; if you need a server relay, add a generic
  `/api/proxy` route — never AI-specific paths.
