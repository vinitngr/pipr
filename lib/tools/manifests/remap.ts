import type { ToolManifest } from "../types";
import { textarea } from "./helpers";

export const remapManifests: ToolManifest[] = [
  {
    id: "object.remap",
    kind: "core",
    name: "Rename Keys",
    category: "text",
    description:
      "Remap output names to friendly variable names — one mapping per line: oldName = newName.",
    icon: "replace",
    keywords: ["rename", "remap", "variable", "normalize", "map", "json"],
    runtime: "shared",
    hidden: true,
    inputs: [
      { key: "json", label: "JSON", type: "json", optional: true },
      { key: "value", label: "Value", type: "any", optional: true },
    ],
    outputs: [{ key: "json", label: "JSON", type: "json" }],
    params: [
      textarea(
        "mapping",
        "Mapping",
        "oldName = newName",
        { help: "One per line: oldName = newName (also accepts oldName -> newName).", rows: 4 }
      ),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/remap")).remap,
    }),
  },
];
