import type { ToolManifest } from "../types";
import { number, p, text, textarea } from "./helpers";

export const htmlManifests: ToolManifest[] = [
  {
    id: "html.template",
    kind: "core",
    name: "HTML Template",
    category: "generators",
    description:
      "Fill {{placeholders}} in an HTML snippet with variables — perfect for invoices, letters and covers.",
    icon: "code",
    keywords: ["invoice", "letter", "template", "variables"],
    runtime: "shared",
    inputs: [{ key: "variables", label: "Variables", type: "json", optional: true }],
    outputs: [{ key: "html", label: "HTML", type: "text" }],
    params: [
      textarea(
        "html",
        "HTML",
        `<h1>Invoice {{number}}</h1>
<p>Billed to <strong>{{client}}</strong> on {{date}}.</p>
<p>Total due: {{total}}</p>`,
        {
          help: "Use {{key}} placeholders — they fill from the variables field.",
          rows: 10,
        }
      ),
      textarea(
        "variables",
        "Variables",
        "number = INV-001\nclient = Acme Corp\ntotal = $1,200.00",
        { help: "One per line: name = value, or JSON object.", rows: 4 }
      ),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/html")).htmlTemplate,
    }),
  },
  {
    id: "html.toPdf",
    kind: "core",
    name: "HTML to PDF",
    category: "generators",
    description:
      "Render HTML (with {{placeholders}}) into a polished PDF page — invoices, covers, reports.",
    icon: "file-down",
    keywords: ["invoice", "letter", "template", "print", "variables"],
    runtime: "browser",
    inputs: [{ key: "variables", label: "Variables", type: "json", optional: true }],
    outputs: [{ key: "pdf", label: "PDF", type: "pdf" }],
    params: [
      textarea(
        "html",
        "HTML",
        `<h1>Invoice {{number}}</h1>
<p>Billed to <strong>{{client}}</strong> on {{date}}.</p>
<table style="width:100%;border-collapse:collapse;margin-top:16px">
  <tr style="background:#f4f4f5">
    <th style="text-align:left;padding:8px">Item</th>
    <th style="text-align:right;padding:8px">Amount</th>
  </tr>
  <tr><td style="padding:8px">Consulting</td><td style="text-align:right;padding:8px">{{total}}</td></tr>
</table>
<p style="margin-top:24px;font-size:12px;color:#666">Thanks for your business.</p>`,
        {
          help: "Use {{key}} placeholders — they fill from the variables field.",
          rows: 12,
        }
      ),
      textarea(
        "variables",
        "Variables",
        "number = INV-001\nclient = Acme Corp\ntotal = $1,200.00",
        { help: "One per line: name = value, or JSON object.", rows: 4 }
      ),
      text("filename", "File name", "invoice.pdf"),
      number("margin", "Page margin (px)", 24, { min: 0 }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/html")).htmlToPdfTool,
    }),
  },
  {
    id: "html.preview",
    kind: "core",
    name: "HTML Preview",
    category: "generators",
    description:
      "Render an HTML snippet live in the output panel — great as a visual preview node in any workflow.",
    icon: "eye",
    keywords: ["preview", "render", "html", "live", "viewer"],
    runtime: "shared",
    inputs: [{ key: "html", label: "HTML", type: "text", optional: true, multiline: true }],
    outputs: [{ key: "html", label: "HTML", type: "text" }],
    params: [
      textarea(
        "html",
        "HTML (if no input connected)",
        `<div style="font-family:system-ui;padding:16px">
  <h2>Live HTML Preview</h2>
  <p>Connect an HTML output or edit here to render it live.</p>
</div>`,
        { rows: 10 }
      ),
    ],
    ui: { hideParams: ["html"] },
    load: async () => ({
      kind: "core",
      run: (await import("../impl/html")).htmlPreview,
    }),
  },
];

void p;
