<div align="center">

<img src="app/icon.svg" alt="Pipr" width="160" />

# Pipr

### The local-first PDF toolkit & workflow studio

**Every tool is a node. Every workflow is a graph. Everything stays on your device.**

[Local-first](#-privacy-by-default) · [No account](#-privacy-by-default) · [Works offline](#-privacy-by-default)

</div>

---

## ✨ What is Pipr?

Pipr is a **studio for documents and data**. Instead of hunting for a different
website for every little task — merge a PDF here, extract text there, build an
invoice somewhere else — you get one place where everything is a **small,
composable node**, and every task is a **workflow you can see, run and edit**.

Nothing is a black box. Open any built-in workflow and it's just nodes on a
canvas — change it, rerun it, make it yours.

---

## 🧩 The three big ideas

### 1 · Nodes are tiny base images

A node does **one small thing**: split text, resize an image, pull a field out
of JSON, render HTML to PDF. They take **many inputs** and emit **many
outputs** — and every single parameter is a real, connectable port.

```
  Split ──────▶ JS Function ──────▶ HTML to PDF
 (one per line)   (parse & total)      ({{fields}} filled)
```

### 2 · Tools are specialized views

A tool is a friendly face over one node: curated inputs, curated outputs, and
**no hidden "Options" menu anywhere**. Every setting you can change is a field
you can see and touch.

### 3 · Tools are literally workflows

Because tools are built-in workflows, the line between "using an app" and
"building your own" disappears:

- Run a tool → it's a one-node workflow under the hood
- Copy it → now it's **your** workflow, editable on the canvas
- Tweak any step → done, it's a new tool

---

## 🚀 What you can do

### 📄 PDF — the full workbench

| Tool | What it does |
|---|---|
| **Merge** | Combine many PDFs into one, in order |
| **Split** | Every page, every N pages, or custom ranges |
| **Extract / Remove pages** | Keep the pages you need, drop the rest |
| **Rotate / Reorder** | Fix sideways scans and shuffled scans |
| **Page numbers** | Stamp clean numbers with position & format controls |
| **Overlay text** | Watermarks, stamps, headers, footers |
| **Lock / Unlock** | Password-protect or strip protection |
| **Metadata / Info** | Read and rewrite title, author, keywords |
| **Flatten** | Turn form fields into fixed ink |
| **Optimize / Compress** | Smaller files — stream compression or full re-render with quality + DPI + grayscale |
| **Redact** | Black out emails, phones, cards, ID numbers, URLs, custom words & your own regex |
| **From images / From text** | Build PDFs from image sets or typed content |
| **Preview** | A live viewer node you can drop anywhere |
| **PDF Editor** | A full visual editor — move, redact, annotate page by page |

### 🖌️ Generate — documents that build themselves

| Tool | What it does |
|---|---|
| **HTML to PDF** | Write HTML with `{{placeholders}}`, get a polished page |
| **HTML Template** | Fill `{{variables}}` into any HTML snippet |
| **Markdown → PDF** | Clean, styled documents out of the box — with a **Styles field** where you can override any part with your own CSS |
| **Markdown → HTML** | The same styling, as HTML you can pipe anywhere |
| **Password / Number** | Strong randoms and dice-roll numbers |

### 🔤 Text & data — glue for everything

| Tool | What it does |
|---|---|
| **Contains / Case / Replace / Trim** | Everyday text surgery |
| **Split / Join / Slice** | Lists in, lists out — one value per line |
| **Contains Value** | Ask "is this in the list?" — exact or as a substring |
| **Calculate** | Math expressions right in the graph |
| **Hash** | SHA digests for integrity checks |
| **JS Function** | Six inputs, a code box, named outputs — the honest escape hatch |

### 🗂️ Files — view everything, lose nothing

| Tool | What it does |
|---|---|
| **View File** | Open **any** file: PDFs, images, video, audio, text, JSON… |
| **Zip / Unzip** | Bundle and unpack archives |
| **Rename** | Pattern-based batch naming: `{name}-{date}-{n}` |
| **File Info** | Name, type, size — readable at a glance |
| **Text File / Read Text** | Turn text into files and back |

### 🔐 Security & secrets — yours alone

| Tool | What it does |
|---|---|
| **Keypair** | Generate SSH-ready key pairs |
| **Encrypt / Decrypt** | Symmetric crypto with passwords |
| **JWT Sign / Decode** | Tokens, locally |
| **Secrets** | Store API keys once, inject them into workflows safely |

### 🤖 AI — one node, any workflow

| Tool | What it does |
|---|---|
| **Gemini** | Send a prompt (plus any connected context) and get structured output — with your key stored **on your device only** |

---

## 👀 The universal viewer

Any file output — PDF, image, video, audio, JSON, CSV, code — renders right in
the output panel. Preview first, download only if you want it. Files you keep
land in **Files**, where they stay organized and viewable forever.

---

## ⭐ Starred · 🕘 History · 📁 Files

- **Star** any tool or workflow → it's pinned on your home page
- **Every run** is recorded — inputs, timing, outputs — revisitable anytime
- **Files** you create are saved and can be piped into the next workflow

Turn history off anytime in **Settings → History & privacy** if you prefer
zero traces.

---

## 🔒 Privacy by default

Pipr is **local-first**, and that's not a slogan:

- 🔴 **No uploads.** Your PDFs, keys and prompts never leave the device.
- 🔴 **No account.** No email, no tracking, no "sign in to continue".
- 🔴 **No cloud.** Storage is local; everything works offline.
- 🟢 **Your AI keys stay yours** — stored locally, used only for your calls.

> The only network request Pipr ever makes is the AI call *you* configure.

---

## 🏗️ How a real workflow looks

The built-in **Invoice** workflow is the perfect example — no giant monolith,
just five honest nodes:

```
┌──────────────┐   ┌─────────┐   ┌───────────────┐   ┌──────────────┐
│ Workflow     │   │ Split   │   │ JS Function   │   │ HTML to PDF  │
│ Inputs       │──▶│ (one    │──▶│ parse lines,  │──▶│ render the   │
│ items, name… │   │ per line│   │ sum, tax, rows│   │ receipt      │
└──────────────┘   └─────────┘   └───────────────┘   └──────┬───────┘
                                                            ▼
                                                    ┌──────────────┐
                                                    │ Workflow     │
                                                    │ Output: PDF  │
                                                    └──────────────┘
```

Every arrow is a real connection. Every box is editable. The math lives in a
JS Function you can open and read. That's the whole philosophy.

---

## 🧠 Principles Pipr is built on

1. **Small nodes over big tools** — compose, don't monolith
2. **No hidden options** — if it can change the output, it's a visible field
3. **Honest outputs** — only what you wired to the Output node comes back
4. **Wired beats typed** — connect a value once, reuse it everywhere
5. **Local or nothing** — your files and keys never travel

---

## 💬 Coming soon: Community

The next stop is the **Pipr Community** — a place where you'll be able to
**publish your own workflows** and install ones shared by others, straight
from the editor. It's coming with the hosted platform; everything already
works locally today.

---

## ❓ FAQ

<details>
<summary><b>Is my data really never uploaded?</b></summary>
Correct. Rendering, merging, redacting — it all runs in your browser or on
your machine. Files live in local storage that you control.
</details>

<details>
<summary><b>Can I edit a built-in tool?</b></summary>
Yes — every built-in workflow can be copied into your own editable graph.
Change any node, delete any step, add your own.
</details>

<details>
<summary><b>What are the dots on the nodes?</b></summary>
Every parameter is an input port. Leave it unwired and it uses the value you
typed; wire it and the connected value wins while it runs.
</details>

<details>
<summary><b>Does redaction truly remove text?</b></summary>
Redact paints opaque boxes over matches. For legal-grade removal, flatten or
print afterwards — Pipr tells you this in the tool itself.
</details>

<details>
<summary><b>Which file types can the viewer open?</b></summary>
PDF, images, video, audio, plain text, code, JSON, CSV, YAML and more —
anything your browser can render, Pipr shows inline.
</details>

---

<div align="center">

**Pipr** — small nodes, big workflows, zero cloud.

</div>
