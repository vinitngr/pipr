import type { ToolManifest } from "../types";
import { textarea } from "./helpers";

const codeInputs = ["a", "b", "c", "d", "e", "f"].map((key) => ({
  key,
  label: key,
  type: "any" as const,
  optional: true,
}));

export const codeManifests: ToolManifest[] = [
  {
    id: "code.js",
    kind: "core",
    name: "JS Function",
    category: "text",
    description:
      "Run a small JavaScript snippet. Access inputs as `inputs.a`..`inputs.f`; return an object whose keys become output ports.",
    icon: "terminal",
    keywords: ["javascript", "function", "code", "snippet", "expression"],
    runtime: "browser",
    hidden: true,
    inputs: codeInputs,
    outputs: [{ key: "result", label: "Result", type: "json" }],
    params: [
      textarea(
        "code",
        "Code",
        "return { result: (inputs.a || '') + ' ' + (inputs.b || '') };",
        {
          rows: 6,
          help: "Use `return { key: value }` to send named outputs.",
        }
      ),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/code")).run,
    }),
  },
];
