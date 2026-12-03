import type { ToolManifest } from "../types";
import { checkbox, number, select, text, textarea } from "./helpers";

const anyOptional = ["a", "b", "c", "d", "e", "f"].map((key) => ({
  key,
  label: key,
  type: "any" as const,
  optional: true,
}));

export const apiManifests: ToolManifest[] = [
  {
    id: "api.request",
    kind: "core",
    name: "API Request",
    category: "text",
    description:
      "Call an HTTP API from this browser. Interpolate inputs with {a}–{f} in the URL, headers and body. Returns parsed JSON, raw text and the status code.",
    icon: "cloud",
    keywords: ["http", "fetch", "rest", "webhook", "api", "request"],
    runtime: "browser",
    hidden: true,
    inputs: anyOptional,
    outputs: [
      { key: "json", label: "JSON", type: "json" },
      { key: "text", label: "Text", type: "text" },
      { key: "status", label: "Status", type: "number" },
    ],
    params: [
      select(
        "method",
        "Method",
        ["GET", "POST", "PUT", "PATCH", "DELETE"],
        "GET",
        { group: "Request" }
      ),
      text("url", "URL", "", {
        group: "Request",
        help: "Use {a}–{f} for values from inputs, e.g. https://api.example.com/items/{a}",
      }),
      textarea("headers", "Headers", "", {
        group: "Request",
        rows: 4,
        help: "One per line, e.g. Authorization: Bearer {a}. Values may use {a}–{f}.",
      }),
      textarea("body", "Body", "", {
        group: "Body",
        rows: 6,
        help: "Sent for POST, PUT, PATCH and DELETE. JSON bodies can interpolate {a}–{f}.",
      }),
      checkbox("relay", "Send via local relay", false, {
        group: "Advanced",
        help: "Route through Pipr's local /api/relay to bypass browser CORS. The request stays on your machine.",
      }),
      number("timeoutMs", "Timeout (ms)", 20000, {
        group: "Advanced",
        min: 1000,
        step: 1000,
      }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/api")).apiRequest,
    }),
  },
];
