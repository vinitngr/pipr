import type {
  ParamValue,
  StoredWorkflow,
  WorkflowEdge,
  WorkflowNode,
} from "@/lib/types";

function node(
  id: string,
  type: string,
  x: number,
  y: number,
  params: Record<string, ParamValue> = {}
): WorkflowNode {
  return { id, type, x, y, params };
}

function edge(
  id: string,
  from: string,
  fromPort: string,
  to: string,
  toPort: string
): WorkflowEdge {
  return { id, from, fromPort, to, toPort };
}

function workflow(
  id: string,
  name: string,
  icon: string,
  desc: string,
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): StoredWorkflow {
  return {
    id,
    name,
    desc,
    icon,
    builtin: true,
    version: 1,
    createdAt: 0,
    updatedAt: 0,
    history: [],
    nodes,
    edges,
  };
}

const secure = workflow(
  "bw-secure",
  "Secure & Share",
  "shield-check",
  "Watermark a PDF, lock it with a password you choose, and get both back.",
  [
    node("in", "io.input", 40, 80, {
      name: "pdf",
      label: "PDF to secure",
      valueType: "pdf",
    }),
    node("pw", "io.input", 40, 280, {
      name: "password",
      label: "Open password",
      valueType: "text",
      required: true,
      maskInput: true,
      help: "Used to lock the PDF; remember it — we never store it.",
    }),
    node("wm", "pdf.overlayText", 340, 40, {
      text: "CONFIDENTIAL",
      position: "diagonal-center",
      angle: 45,
      size: 60,
      color: "#e5484d",
      opacity: 0.18,
    }),
    node("lock", "pdf.lock", 660, 60),
    node("o1", "io.output", 980, 80, {
      name: "securedPdf",
      label: "Secured PDF",
    }),
    node("o2", "io.output", 980, 280, {
      name: "password",
      label: "Password used",
    }),
  ],
  [
    edge("e0", "in", "value", "wm", "pdf"),
    edge("e1", "wm", "pdf", "lock", "pdf"),
    edge("e2", "pw", "value", "lock", "$userPassword"),
    edge("e3", "lock", "pdf", "o1", "value"),
    edge("e4", "pw", "value", "o2", "value"),
  ]
);

const mergeNumber = workflow(
  "bw-merge-number",
  "Merge & Number",
  "book-open",
  "Merge several PDFs, add page numbers and set the document title.",
  [
    node("in", "io.input", 40, 60, {
      name: "pdfs",
      label: "PDFs (in order)",
      valueType: "pdf[]",
    }),
    node("t", "io.input", 40, 300, {
      name: "title",
      label: "Document title",
      valueType: "text",
      default: "Merged document",
    }),
    node("m", "pdf.merge", 340, 40),
    node("s", "pdf.overlayText", 640, 40, {
      text: "Page {n} of {total}",
      position: "bottom-center",
      size: 10,
      opacity: 1,
      angle: 0,
    }),
    node("md", "pdf.metadata", 960, 120),
    node("o", "io.output", 1260, 120, { name: "pdf", label: "Merged PDF" }),
  ],
  [
    edge("e0", "in", "value", "m", "pdfs"),
    edge("e1", "m", "pdf", "s", "pdf"),
    edge("e2", "s", "pdf", "md", "pdf"),
    edge("e3", "t", "value", "md", "$title"),
    edge("e4", "md", "pdf", "o", "value"),
  ]
);

const splitZip = workflow(
  "bw-split-zip",
  "Split to ZIP",
  "folder-archive",
  "Split a PDF into single pages and download them as one ZIP.",
  [
    node("in", "io.input", 40, 80, {
      name: "pdf",
      label: "PDF",
      valueType: "pdf",
    }),
    node("sp", "pdf.split", 340, 60, { mode: "Every page" }),
    node("z", "file.zip", 660, 40, { filename: "pages.zip" }),
    node("c", "list.count", 660, 260),
    node("o", "io.output", 960, 80, { name: "zip", label: "ZIP of pages" }),
    node("o2", "io.output", 960, 260, { name: "count", label: "Page files" }),
  ],
  [
    edge("e0", "in", "value", "sp", "pdf"),
    edge("e1", "sp", "pdfs", "z", "files"),
    edge("e2", "sp", "pdfs", "c", "items"),
    edge("e3", "z", "zip", "o", "value"),
    edge("e4", "c", "count", "o2", "value"),
  ]
);

const pageNumbers = workflow(
  "bw-page-numbers",
  "Page Numbers",
  "hash",
  "Add page numbers with a configurable format and position.",
  [
    node("in", "io.input", 40, 60, {
      name: "pdf",
      label: "PDF",
      valueType: "pdf",
    }),
    node("format", "io.input", 40, 240, {
      name: "format",
      label: "Format",
      valueType: "text",
      default: "Page {n} of {total}",
    }),
    node("position", "io.input", 40, 400, {
      name: "position",
      label: "Position",
      valueType: "text",
      default: "bottom-center",
    }),
    node("num", "pdf.overlayText", 420, 160, {
      size: 10,
      margin: 28,
      opacity: 1,
      angle: 0,
    }),
    node("o", "io.output", 760, 160, { name: "pdf", label: "Numbered PDF" }),
  ],
  [
    edge("e0", "in", "value", "num", "pdf"),
    edge("e1", "format", "value", "num", "$text"),
    edge("e2", "position", "value", "num", "$position"),
    edge("e3", "num", "pdf", "o", "value"),
  ]
);

const aiGemini = workflow(
  "bw-ai-gemini",
  "AI Story (Gemini) → PDF",
  "sparkles",
  "Send a prompt to a Gemini-compatible API, parse the {title, content} JSON it returns, and turn it into a PDF. The request goes through Pipr's local relay by default to bypass browser CORS.",
  [
    node("apiKey", "io.input", 40, 60, {
      name: "apiKey",
      label: "API key",
      valueType: "text",
      required: true,
      maskInput: true,
      help: "Used in the request URL — paste your key each time.",
    }),
    node("baseUrl", "io.input", 40, 240, {
      name: "baseUrl",
      label: "Base URL",
      valueType: "text",
      default: "https://generativelanguage.googleapis.com",
    }),
    node("model", "io.input", 40, 420, {
      name: "model",
      label: "Model",
      valueType: "text",
      default: "gemini-2.0-flash",
    }),
    node("prompt", "io.input", 40, 600, {
      name: "prompt",
      label: "Your prompt",
      valueType: "text",
      required: true,
      help: "What you want the AI to write.",
    }),
    node("maxTokens", "io.input", 40, 780, {
      name: "maxTokens",
      label: "Max tokens",
      valueType: "number",
      default: "4096",
      help: "Cap on the response length. Thinking models spend from this budget too — raise it for longer stories.",
    }),
    node("temp", "const.number", 280, 60, { value: 0.2 }),
    node("sys", "const.text", 280, 400, {
      value:
        "You are a dramatic story teller AI. Whatever the user asks, write a vivid, dramatic story in long form. Always reply with JSON containing 'title' and 'content' fields. The 'content' field is the story body; 'title' is a short headline.",
    }),
    node("relay", "const.boolean", 280, 580, { value: true }),
    node("body", "text.template", 540, 220, {
      template:
        '{"contents":[{"parts":[{"text":"{a}\\n\\n{b}"}]}],"generationConfig":{"temperature":{c},"maxOutputTokens":{d},"responseMimeType":"application/json"}}',
    }),
    node("url", "text.template", 540, 400, {
      template: "{a}/v1beta/models/{b}:generateContent?key={c}",
    }),
    node("api", "api.request", 800, 320, {
      method: "POST",
      headers: "Content-Type: application/json",
    }),
    node("text", "json.get", 1060, 200, {
      path: "candidates[0].content.parts[0].text",
    }),
    node("title", "json.get", 1060, 360, { path: "title" }),
    node("content", "json.get", 1060, 500, { path: "content" }),
    node("final", "text.template", 1320, 360, {
      template: "{a}\n\n{b}",
    }),
    node("pdf", "pdf.fromText", 1580, 360, {
      filename: "ai-story.pdf",
      fontSize: 14,
    }),
    node("oPdf", "io.output", 1860, 280, {
      name: "pdf",
      label: "Story PDF",
    }),
    node("oTitle", "io.output", 1860, 460, {
      name: "title",
      label: "Title",
    }),
  ],
  [
    edge("e1", "sys", "text", "body", "a"),
    edge("e2", "prompt", "value", "body", "b"),
    edge("e3", "temp", "number", "body", "c"),
    edge("e4", "maxTokens", "value", "body", "d"),
    edge("e5", "baseUrl", "value", "url", "a"),
    edge("e6", "model", "value", "url", "b"),
    edge("e7", "apiKey", "value", "url", "c"),
    edge("e8", "body", "text", "api", "$body"),
    edge("e9", "url", "text", "api", "$url"),
    edge("e9b", "relay", "boolean", "api", "$relay"),
    edge("e10", "api", "json", "text", "json"),
    edge("e11", "text", "value", "title", "json"),
    edge("e12", "text", "value", "content", "json"),
    edge("e13", "title", "value", "final", "a"),
    edge("e14", "content", "value", "final", "b"),
    edge("e15", "final", "text", "pdf", "$text"),
    edge("e16", "title", "value", "pdf", "$title"),
    edge("e17", "pdf", "pdf", "oPdf", "value"),
    edge("e18", "title", "value", "oTitle", "value"),
  ]
);

const invoiceCode = `// Parse "name | qty | price" lines, compute the totals and build the table rows.
const rawLines = Array.isArray(inputs.a)
  ? inputs.a.map(String)
  : String(inputs.a || "").split(/\\r?\\n/);
const lines = rawLines.map((s) => s.trim()).filter(Boolean);
if (!lines.length) {
  throw new Error("Add at least one item — one per line: name | qty | price");
}
// "Rs 1,299.50" -> 1299.5 · "1 200" -> 1200 (space-separated thousands).
const parseMoney = (raw) => {
  const cleaned = String(raw).replace(/[^0-9.,-]/g, "");
  if (!cleaned) return NaN;
  const hasDot = cleaned.includes(".");
  const hasComma = cleaned.includes(",");
  let normalized = cleaned;
  if (hasDot && hasComma) {
    normalized = cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
      ? cleaned.replace(/\\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");
  } else if (hasComma) {
    const tail = cleaned.split(",").pop() || "";
    normalized = tail.length === 3 || tail.length === 0
      ? cleaned.replace(/,/g, "")
      : cleaned.replace(",", ".");
  }
  const value = Number(normalized.replace(/\\s/g, ""));
  return Number.isFinite(value) ? value : NaN;
};
const items = lines.map((line, index) => {
  const label = "Item " + (index + 1) + ' ("' + line.slice(0, 40) + '")';
  const parts = line.includes("|") ? line.split("|") : line.split(",");
  if (parts.length < 2) throw new Error(label + ' needs a price too — e.g. "T-shirt | 2 | 499"');
  const name = parts[0].trim();
  if (!name) throw new Error(label + " needs a name");
  if (parts.length > 3) throw new Error(label + ': too many values — use "name | qty | price"');
  const qty = parts.length === 3 && parts[1].trim() ? parseMoney(parts[1]) : 1;
  if (Number.isNaN(qty)) throw new Error(label + ": quantity is not a number");
  const price = parseMoney(parts[parts.length - 1]);
  if (Number.isNaN(price)) throw new Error(label + ": price is not a number");
  return { name: name, qty: qty, price: price };
});
const taxPercent = Number(inputs.d) || 0;
const subtotal = items.reduce(
  (sum, item) => sum + Math.round(item.qty * item.price * 100) / 100,
  0
);
const tax = Math.round(subtotal * taxPercent) / 100;
const total = subtotal + tax;
const money = (value) => {
  const fixed = (Math.round(Math.abs(value) * 100) / 100).toFixed(2);
  const parts = fixed.split(".");
  const whole = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
  return (value < 0 ? "-" : "") + "$" + whole + "." + parts[1];
};
const qtyLabel = (qty) => (Number.isInteger(qty) ? String(qty) : String(Math.round(qty * 100) / 100));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rows = items.map((item, index) => {
  const shade = index % 2 === 1 ? ' style="background:#fafafa"' : "";
  return "<tr" + shade + ">"
    + '<td style="padding:8px 10px">' + esc(item.name) + "</td>"
    + '<td style="padding:8px 10px;text-align:center">' + qtyLabel(item.qty) + "</td>"
    + '<td style="padding:8px 10px;text-align:right">' + money(item.price) + "</td>"
    + '<td style="padding:8px 10px;text-align:right">' + money(item.qty * item.price) + "</td>"
    + "</tr>";
}).join("");
const date = new Date().toISOString().slice(0, 10);
return { result: {
  client: inputs.b || "—",
  number: inputs.c || "",
  date: date,
  rows: rows,
  subtotal: money(subtotal),
  tax: money(tax),
  total: money(total),
  taxPercent: taxPercent,
} };`;

const invoiceTemplate = `<div style="font-family:Helvetica,Arial,sans-serif;padding:48px;color:#1a1a1e;font-size:12px">
  <table style="width:100%;border-collapse:collapse">
    <tr>
      <td style="font-size:22px;font-weight:bold">Pipr</td>
      <td style="font-size:14px;color:#6b6b76;text-align:right;vertical-align:bottom">INVOICE {{number}}</td>
    </tr>
    <tr><td colspan="2" style="font-size:11px;color:#8a8a94;text-align:right;padding-top:2px">{{date}}</td></tr>
  </table>
  <div style="border-top:1.4px solid #d9d9de;margin:14px 0 26px"></div>
  <div style="font-size:9px;letter-spacing:1px;color:#8a8a94">BILLED TO</div>
  <div style="font-size:14px;margin-top:6px">{{client}}</div>
  <table style="width:100%;border-collapse:collapse;margin-top:26px">
    <tr style="background:#f4f4f5">
      <th style="text-align:left;padding:8px 10px;font-weight:normal;color:#73737e;font-size:9px;letter-spacing:1px">ITEM</th>
      <th style="text-align:center;padding:8px 10px;font-weight:normal;color:#73737e;font-size:9px;letter-spacing:1px">QTY</th>
      <th style="text-align:right;padding:8px 10px;font-weight:normal;color:#73737e;font-size:9px;letter-spacing:1px">PRICE</th>
      <th style="text-align:right;padding:8px 10px;font-weight:normal;color:#73737e;font-size:9px;letter-spacing:1px">AMOUNT</th>
    </tr>
    {{rows}}
  </table>
  <table style="width:100%;border-collapse:collapse;margin-top:14px">
    <tr>
      <td style="padding:5px 10px;color:#6b6b76;text-align:right;width:70%">Subtotal</td>
      <td style="padding:5px 10px;text-align:right">{{subtotal}}</td>
    </tr>
    <tr>
      <td style="padding:5px 10px;color:#6b6b76;text-align:right">Tax ({{taxPercent}}%)</td>
      <td style="padding:5px 10px;text-align:right">{{tax}}</td>
    </tr>
    <tr>
      <td style="padding:8px 10px;font-weight:bold;text-align:right;border-top:1px solid #cfcfd6">Total</td>
      <td style="padding:8px 10px;font-weight:bold;text-align:right;border-top:1px solid #cfcfd6">{{total}}</td>
    </tr>
  </table>
  <p style="margin-top:28px;color:#6b6b76">Thanks for your business.</p>
</div>`;

const invoice = workflow(
  "bw-invoice",
  "Invoice / Receipt",
  "receipt",
  "List the items with prices — subtotal, tax and total are computed automatically and stamped into a clean PDF receipt.",
  [
    node("client", "io.input", 40, 40, {
      name: "client",
      label: "Client name",
      valueType: "text",
      default: "Acme Corp",
    }),
    node("invoiceNumber", "io.input", 40, 160, {
      name: "invoiceNumber",
      label: "Invoice number",
      valueType: "text",
      default: "INV-001",
    }),
    node("items", "io.input", 40, 280, {
      name: "items",
      label: "Items",
      valueType: "text",
      multiline: true,
      default: "T-shirt | 2 | 499\nTote bag | 1 | 350",
      help: 'One item per line: "name | qty | price". Blank qty counts as 1.',
    }),
    node("tax", "io.input", 40, 400, {
      name: "taxPercent",
      label: "Tax %",
      valueType: "number",
      default: 18,
    }),
    node("lines", "text.split", 320, 280, { separator: "\n" }),
    node("calc", "code.js", 580, 200, { code: invoiceCode }),
    node("pdf", "html.toPdf", 900, 200, { html: invoiceTemplate, filename: "invoice.pdf" }),
    node("o", "io.output", 1200, 200, { name: "invoice", label: "Invoice PDF" }),
  ],
  [
    edge("e0", "client", "value", "calc", "b"),
    edge("e1", "invoiceNumber", "value", "calc", "c"),
    edge("e2", "items", "value", "lines", "text"),
    edge("e3", "tax", "value", "calc", "d"),
    edge("e4", "lines", "list", "calc", "a"),
    edge("e5", "calc", "result", "pdf", "variables"),
    edge("e6", "pdf", "pdf", "o", "value"),
  ]
);

export const builtinWorkflows: StoredWorkflow[] = [
  secure,
  mergeNumber,
  splitZip,
  pageNumbers,
  invoice,
  aiGemini,
];

export function getBuiltinWorkflow(id: string): StoredWorkflow | undefined {
  return builtinWorkflows.find((workflowItem) => workflowItem.id === id);
}
