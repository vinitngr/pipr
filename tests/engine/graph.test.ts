import { describe, expect, it } from "vitest";
import { topologicalOrder, validateWorkflow } from "@/lib/engine/graph";
import { getNodeDefinition } from "@/lib/tools/registry";
import type { WorkflowGraph } from "@/lib/types";

const OK_RESOLVE = (type: string) => getNodeDefinition(type);

describe("engine/graph", () => {
  it("orders simple linear graph", () => {
    const graph: WorkflowGraph = {
      nodes: [
        { id: "a", type: "io.input", x: 0, y: 0, params: { name: "x", valueType: "pdf" } },
        { id: "b", type: "pdf.merge", x: 100, y: 0, params: {} },
        { id: "c", type: "io.output", x: 200, y: 0, params: { name: "result" } },
      ],
      edges: [
        { id: "e1", from: "a", fromPort: "value", to: "b", toPort: "pdfs" },
        { id: "e2", from: "b", fromPort: "pdf", to: "c", toPort: "value" },
      ],
    };
    const order = topologicalOrder(graph);
    expect(order).toEqual(["a", "b", "c"]);
  });

  it("throws on cycles", () => {
    const graph: WorkflowGraph = {
      nodes: [
        { id: "a", type: "io.input", x: 0, y: 0, params: { name: "x", valueType: "pdf" } },
        { id: "b", type: "io.output", x: 0, y: 0, params: { name: "result" } },
      ],
      edges: [
        { id: "e1", from: "a", fromPort: "value", to: "b", toPort: "value" },
        { id: "e2", from: "b", fromPort: "value", to: "a", toPort: "value" },
      ],
    };
    expect(() => topologicalOrder(graph)).toThrow();
  });

  it("validates unknown types", () => {
    const issues = validateWorkflow(
      {
        nodes: [
          { id: "a", type: "definitely.not.a.thing", x: 0, y: 0, params: {} },
        ],
        edges: [],
      },
      { resolve: OK_RESOLVE }
    );
    expect(issues.some((issue) => issue.includes("Unknown"))).toBe(true);
  });

  it("rejects type mismatch", () => {
    const issues = validateWorkflow(
      {
        nodes: [
          { id: "a", type: "io.input", x: 0, y: 0, params: { name: "x", valueType: "text" } },
          { id: "b", type: "pdf.merge", x: 100, y: 0, params: {} },
        ],
        edges: [{ id: "e1", from: "a", fromPort: "value", to: "b", toPort: "pdfs" }],
      },
      { resolve: OK_RESOLVE }
    );
    expect(issues.some((issue) => /Cannot connect/.test(issue))).toBe(true);
  });
});
