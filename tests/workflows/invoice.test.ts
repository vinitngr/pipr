import { describe, expect, it } from "vitest";
import { getWorkflow, getNodeDefinition } from "@/lib/tools/registry";
import { validateWorkflow } from "@/lib/engine/graph";
import { executeGraph } from "@/lib/engine/execute";
import * as code from "@/lib/tools/impl/code";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("workflows/bw-invoice — built from small nodes", () => {
  const workflow = getWorkflow("bw-invoice");
  if (!workflow) throw new Error("bw-invoice built-in is missing");

  it("no longer contains a dedicated invoice node", () => {
    const types = workflow.nodes.map((node) => node.type);
    expect(types).not.toContain("gen.invoice");
    // The honest composition: inputs → split → js function → html to pdf
    expect(types).toContain("text.split");
    expect(types).toContain("code.js");
    expect(types).toContain("html.toPdf");
  });

  it("the composed graph validates against the registry", () => {
    const issues = validateWorkflow(
      { nodes: workflow.nodes, edges: workflow.edges },
      { resolve: (type) => getNodeDefinition(type) ?? null }
    );
    expect(issues).toEqual([]);
  });

  it("the JS Function node parses items and computes totals", async () => {
    const parser = workflow.nodes.find((node) => node.type === "code.js");
    if (!parser) throw new Error("parser node missing");
    const result = (await run(
      code.run,
      {
        a: ["T-shirt | 2 | 499", "Tote bag | 1 | 350"],
        b: "Acme Corp",
        c: "INV-042",
        d: 18,
      },
      parser.params
    )) as {
      result: {
        subtotal: string;
        tax: string;
        total: string;
        rows: string;
        client: string;
        number: string;
        taxPercent: number;
      };
    };
    expect(result.result.subtotal).toBe("$1,348.00");
    expect(result.result.tax).toBe("$242.64");
    expect(result.result.total).toBe("$1,590.64");
    expect(result.result.rows).toContain("T-shirt");
    expect(result.result.rows).toContain("499");
    expect(result.result.taxPercent).toBe(18);
  });

  it("tolerates currency symbols and comma prices", async () => {
    const parser = workflow.nodes.find((node) => node.type === "code.js");
    if (!parser) throw new Error("parser node missing");
    const result = (await run(
      code.run,
      { a: ["Bundle | 1 | Rs 1,299.50"], b: "Acme Corp", c: "INV-001", d: 0 },
      parser.params
    )) as { result: { subtotal: string } };
    expect(result.result.subtotal).toBe("$1,299.50");
  });

  it("throws honest errors for broken item lines", async () => {
    const parser = workflow.nodes.find((node) => node.type === "code.js");
    if (!parser) throw new Error("parser node missing");
    await expect(
      run(code.run, { a: ["just a name"], b: "", c: "", d: 0 }, parser.params)
    ).rejects.toThrow(/needs a price/i);
    await expect(
      run(code.run, { a: [], b: "", c: "", d: 0 }, parser.params)
    ).rejects.toThrow(/at least one item/i);
  });

  it("the split step feeds the parser one item per line", async () => {
    // The browser-only html.toPdf step is excluded — this test covers the
    // composition up to and including the parsed totals.
    const skip = new Set(["pdf", "o"]);
    const graph = {
      nodes: workflow.nodes.filter((node) => !skip.has(node.id)),
      edges: workflow.edges.filter(
        (edge) => !skip.has(edge.from) && !skip.has(edge.to)
      ),
    };
    const result = await executeGraph(graph, {
      items: "T-shirt | 2 | 499\nTote bag | 1 | 350",
      client: "Ada Lovelace",
      invoiceNumber: "INV-042",
      taxPercent: 18,
    });
    const calc = result.results["calc"] as {
      result?: { total: string; client: string; number: string };
    };
    expect(calc.result?.total).toBe("$1,590.64");
    expect(calc.result?.client).toBe("Ada Lovelace");
    expect(calc.result?.number).toBe("INV-042");
  });
});
