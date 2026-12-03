import type { ToolManifest } from "../types";

const numberInput = (key: string) => ({
  key,
  label: key.toUpperCase(),
  type: "number" as const,
  optional: true,
});

export const mathManifests: ToolManifest[] = [
  {
    id: "math.calculate",
    kind: "core",
    name: "Math Calculate",
    category: "math",
    description:
      "Evaluate an expression with the connected numbers — a + b * 2, min(a, b), round(a / 3, 2), sqrt(a).",
    icon: "calculator",
    keywords: ["math", "calculate", "expression", "multiply", "add", "sum"],
    runtime: "shared",
    hidden: true,
    inputs: [
      numberInput("a"),
      numberInput("b"),
      numberInput("c"),
      numberInput("d"),
      numberInput("e"),
      numberInput("f"),
    ],
    outputs: [{ key: "number", label: "Number", type: "number" }],
    params: [
      {
        key: "expression",
        label: "Expression",
        type: "text",
        default: "a + b",
        help: "Use a–f, + − * / % ^ and min, max, round, floor, ceil, abs, sqrt, pow.",
      },
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/math")).calculate,
    }),
  },
];
