import { describe, expect, it } from "vitest";
import { executeGraph } from "@/lib/engine/execute";
import type { WorkflowGraph } from "@/lib/types";

const graph: WorkflowGraph = {
  nodes: [
    {
      id: "inp",
      type: "io.input",
      x: 0,
      y: 0,
      params: { name: "input", label: "Input", valueType: "text", required: false },
    },
    {
      id: "kp",
      type: "sec.keypair",
      x: 300,
      y: 0,
      params: { keySize: 2048, comment: "" },
    },
    {
      id: "out",
      type: "io.output",
      x: 620,
      y: 0,
      params: { name: "result", label: "Result" },
    },
  ],
  edges: [
    { id: "e1", from: "kp", fromPort: "publicText", to: "out", toPort: "value" },
  ],
};

describe("engine: workflow output carries only the wired value", () => {
  it("outputs ONLY the wired value", async () => {
    const result = await executeGraph(graph, {});
    const keys = Object.keys(result.outputs);
    expect(keys).toEqual(["result"]);
    expect(String(result.outputs.result)).toContain("BEGIN PUBLIC KEY");
  });
});

describe("engine: tool-as-workflow template wiring", () => {
  // This mirrors the editor seeding for sec.keypair: one Workflow Input per
  // param (keySize number, comment text) wired into the $-prefixed param
  // ports, and one Workflow Output per curated output (sshText is hidden on
  // the tool page, so only publicText + privateText get output nodes).
  const template: WorkflowGraph = {
    nodes: [
      { id: "inKey", type: "io.input", x: 0, y: 0, params: { name: "keySize", label: "Key size (bits)", valueType: "number", default: "2048", required: false } },
      { id: "inComment", type: "io.input", x: 0, y: 300, params: { name: "comment", label: "Comment (e.g. you@laptop)", valueType: "text", default: "", required: false } },
      { id: "kp", type: "sec.keypair", x: 460, y: 190, params: {} },
      { id: "outPub", type: "io.output", x: 900, y: 60, params: { name: "publicText", label: "Public key (PEM)" } },
      { id: "outPriv", type: "io.output", x: 900, y: 230, params: { name: "privateText", label: "Private key (PEM)" } },
    ],
    edges: [
      { id: "e1", from: "inKey", fromPort: "value", to: "kp", toPort: "$keySize" },
      { id: "e2", from: "inComment", fromPort: "value", to: "kp", toPort: "$comment" },
      { id: "e3", from: "kp", fromPort: "publicText", to: "outPub", toPort: "value" },
      { id: "e4", from: "kp", fromPort: "privateText", to: "outPriv", toPort: "value" },
    ],
  };

  it("runs the wired graph and outputs exactly the curated outputs", async () => {
    const result = await executeGraph(template, {});
    expect(Object.keys(result.outputs).sort()).toEqual(["privateText", "publicText"]);
    expect(String(result.outputs.publicText)).toContain("BEGIN PUBLIC KEY");
    expect(String(result.outputs.privateText)).toContain("BEGIN PRIVATE KEY");
  });

  it("a wired input overrides the node constant (2048 → 4096 flows through the wire)", async () => {
    const result = await executeGraph(template, { keySize: 4096 });
    // 4096-bit PEM ≈ 800 chars vs ≈ 450 for the 2048-bit default
    expect(String(result.outputs.publicText).length).toBeGreaterThan(700);
  }, 30000);
});
