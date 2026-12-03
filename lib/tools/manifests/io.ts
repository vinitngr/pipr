import type { ToolManifest } from "../types";
import { checkbox, p, select, text, textarea } from "./helpers";
import { password } from "./helpers";

export const ioManifests: ToolManifest[] = [
  {
    id: "io.input",
    kind: "core",
    name: "Workflow Input",
    category: "io",
    description:
      "Defines an input of this workflow. Shown as a field when running, and as an input port when this workflow is used as a node.",
    icon: "arrow-down-to-line",
    runtime: "shared",
    hidden: true,
    noParamPorts: true,
    inputs: [],
    outputs: (params) => [
      {
        key: "value",
        label: String(params.name || "value"),
        type: (String(params.valueType || "pdf") as
          | "pdf"
          | "pdf[]"
          | "image"
          | "image[]"
          | "file"
          | "file[]"
          | "text"
          | "number"
          | "boolean"
          | "json"),
        multiline: params.multiline === true,
      },
    ],
    params: [
      text("name", "Name (key)", "input"),
      text("label", "Label", ""),
      select("valueType", "Type", [
        "pdf",
        "pdf[]",
        "image",
        "image[]",
        "file",
        "file[]",
        "text",
        "number",
        "boolean",
        "json",
      ]),
      text("default", "Default (text/number/boolean)", ""),
      checkbox("multiline", "Multi-line field (text only)", false),
      checkbox("required", "Required (no default)", false, {
        help: "Mark this input as required even when the value is empty.",
      }),
      checkbox("maskInput", "Mask the input", false, {
        help: "Render the run panel field as a password-style input.",
      }),
      text("help", "Help text", ""),
    ],
    load: async () => ({ kind: "core", run: (await import("../impl/io")).ioInput }),
  },
  {
    id: "io.output",
    kind: "core",
    name: "Workflow Output",
    category: "io",
    description:
      "Defines an output of this workflow. Results appear in the run panel and as output ports when used as a node.",
    icon: "arrow-up-from-line",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "value", label: "value", type: "any" }],
    outputs: [],
    params: [text("name", "Name (key)", "result"), text("label", "Label", "")],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/io")).ioOutput,
    }),
  },
  {
    id: "io.secret",
    kind: "core",
    name: "Secret",
    category: "io",
    description:
      "A named secret (API key, token) from this browser. Only the name is stored in the workflow — the value never leaves your device.",
    icon: "key-round",
    keywords: ["secret", "api key", "token", "password", "credentials"],
    runtime: "shared",
    hidden: true,
    noParamPorts: true,
    inputs: [],
    outputs: [{ key: "value", label: "Secret", type: "text" }],
    params: [
      text("name", "Secret name (key)", "apiKey", {
        help: "Used to look the value up in this browser, e.g. geminiKey.",
      }),
      text("label", "Label", "", {
        help: "Shown to people running this workflow.",
      }),
      text("help", "Help text", "", {
        help: "Optional note, e.g. where to create the key.",
      }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/io")).ioSecret,
    }),
  },
  {
    id: "const.text",
    kind: "core",
    name: "Text Constant",
    category: "constants",
    description: "A fixed text value, available only in the workflow editor.",
    icon: "type",
    runtime: "shared",
    hidden: true,
    noParamPorts: true,
    inputs: [],
    outputs: [{ key: "text", label: "Text", type: "text" }],
    params: [textarea("value", "Value", "")],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/io")).constText,
    }),
  },
  {
    id: "const.number",
    kind: "core",
    name: "Number Constant",
    category: "constants",
    description: "A fixed number, available only in the workflow editor.",
    icon: "hash",
    runtime: "shared",
    hidden: true,
    noParamPorts: true,
    inputs: [],
    outputs: [{ key: "number", label: "Number", type: "number" }],
    params: [p("value", "Value", "number", 0)],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/io")).constNumber,
    }),
  },
  {
    id: "const.boolean",
    kind: "core",
    name: "Boolean Constant",
    category: "constants",
    description: "A fixed true/false value for the workflow editor.",
    icon: "toggle-left",
    runtime: "shared",
    hidden: true,
    noParamPorts: true,
    inputs: [],
    outputs: [{ key: "boolean", label: "Boolean", type: "boolean" }],
    params: [checkbox("value", "Value", false)],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/io")).constBoolean,
    }),
  },
];
