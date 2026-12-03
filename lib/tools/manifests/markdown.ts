import type { ToolManifest } from "../types";
import { number, text, textarea } from "./helpers";

const mdIn = [
  { key: "markdown", label: "Markdown", type: "text" as const, multiline: true, optional: true },
];

export const markdownManifests: ToolManifest[] = [
  {
    id: "md.toPdf",
    kind: "core",
    name: "Markdown to PDF",
    category: "generators",
    description:
      "Turn markdown into a styled PDF document. Ships with clean document styles — write your own CSS in the Styles field to restyle any part (headings, tables, code, quotes…).",
    icon: "file-text",
    keywords: ["markdown", "md", "pdf", "document", "report", "styles", "css"],
    runtime: "browser",
    inputs: mdIn,
    outputs: [{ key: "pdf", label: "PDF", type: "pdf" }],
    params: [
      textarea("markdown", "Markdown (if no input connected)", "# Hello\n\nWrite **markdown** here.", {
        rows: 6,
      }),
      textarea(
        "css",
        "Styles (CSS)",
        "",
        {
          help: "Advanced — your CSS is appended after the built-in document styles, so it wins. Example: h1{color:#7c3aed} table th{background:#ede9fe}",
          rows: 6,
        }
      ),
      number("margin", "Page margin (px)", 0, { min: 0, max: 120 }),
      text("filename", "Output file name", "document.pdf"),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/markdown")).mdToPdf,
    }),
  },
  {
    id: "md.toHtml",
    kind: "core",
    name: "Markdown to HTML",
    category: "generators",
    description:
      "Convert markdown into styled HTML — preview it, pipe it into HTML to PDF, or save it as a file.",
    icon: "code",
    keywords: ["markdown", "md", "html", "convert", "styles", "css"],
    runtime: "shared",
    inputs: mdIn,
    outputs: [{ key: "html", label: "HTML", type: "text" }],
    params: [
      textarea("markdown", "Markdown (if no input connected)", "# Hello\n\nWrite **markdown** here.", {
        rows: 6,
      }),
      textarea("css", "Styles (CSS)", "", {
        help: "Advanced — appended after the built-in document styles.",
        rows: 6,
      }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/markdown")).mdToHtml,
    }),
  },
];
