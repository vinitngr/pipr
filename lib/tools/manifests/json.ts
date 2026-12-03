import type { ToolManifest } from "../types";
import { number } from "./helpers";

export const jsonManifests: ToolManifest[] = [
  {
    id: "json.stringify",
    kind: "core",
    name: "JSON Stringify",
    category: "text",
    description:
      "Turn an object into a JSON string — safe for embedding in API request bodies.",
    icon: "code",
    keywords: ["dump", "serialize", "encode", "stringify"],
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "value", label: "Value", type: "any" }],
    outputs: [{ key: "text", label: "JSON string", type: "text" }],
    params: [number("indent", "Indent (0 = compact)", 0, { min: 0, max: 8 })],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/json")).stringify,
    }),
  },
  {
    id: "json.parse",
    kind: "core",
    name: "JSON Parse",
    category: "text",
    description:
      "Parse a JSON string into an object — useful after a raw text response.",
    icon: "braces",
    keywords: ["parse", "decode", "deserialize"],
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "JSON string", type: "text" }],
    outputs: [{ key: "json", label: "JSON", type: "json" }],
    params: [],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/json")).parse,
    }),
  },
];
