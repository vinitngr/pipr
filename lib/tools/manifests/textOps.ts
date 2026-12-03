import type { ToolManifest } from "../types";
import { checkbox, text } from "./helpers";

export const textOpsManifests: ToolManifest[] = [
  {
    id: "text.trim",
    kind: "core",
    name: "Trim",
    category: "text",
    description: "Remove whitespace (or specified characters) from the start and end of text.",
    icon: "scissors",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Text", type: "text" }],
    outputs: [{ key: "text", label: "Trimmed", type: "text" }],
    params: [text("chars", "Characters to strip", "", { help: "Leave blank for whitespace." })],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/textOps")).trim,
    }),
  },
  {
    id: "text.split",
    kind: "core",
    name: "Split",
    category: "text",
    description: "Split text by a separator into a list.",
    icon: "split",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Text", type: "text" }],
    outputs: [{ key: "list", label: "List", type: "any" }],
    params: [text("separator", "Separator", ",")],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/textOps")).split,
    }),
  },
  {
    id: "text.contains",
    kind: "core",
    name: "Contains",
    category: "text",
    description: "Check whether text includes a needle substring.",
    icon: "search",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Text", type: "text" }],
    outputs: [{ key: "boolean", label: "Yes / No", type: "boolean" }],
    params: [text("needle", "Needle", "")],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/textOps")).contains,
    }),
  },
  {
    id: "text.lowercase",
    kind: "core",
    name: "Lowercase",
    category: "text",
    description: "Lowercase a string.",
    icon: "type",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Text", type: "text" }],
    outputs: [{ key: "text", label: "Lowercased", type: "text" }],
    params: [],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/textOps")).lowercase,
    }),
  },
  {
    id: "text.uppercase",
    kind: "core",
    name: "Uppercase",
    category: "text",
    description: "Uppercase a string.",
    icon: "type",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Text", type: "text" }],
    outputs: [{ key: "text", label: "Uppercased", type: "text" }],
    params: [],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/textOps")).uppercase,
    }),
  },
];

// Re-export for backwards compatibility.
export { checkbox };
