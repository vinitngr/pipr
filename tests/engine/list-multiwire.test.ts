import { describe, expect, it } from "vitest";
import { executeGraph } from "@/lib/engine/execute";
import type { WorkflowGraph } from "@/lib/types";

// Two Text-to-File nodes, both wired into the same list port of Zip Files.
// The editor allows many wires into list ports; the engine flattens them.
const graph: WorkflowGraph = {
  nodes: [
    { id: "t1", type: "const.text", x: 0, y: 0, params: { value: "public key contents" } },
    { id: "t2", type: "const.text", x: 0, y: 200, params: { value: "private key contents" } },
    { id: "f1", type: "file.textFile", x: 200, y: 0, params: { filename: "pub_key.txt" } },
    { id: "f2", type: "file.textFile", x: 200, y: 200, params: { filename: "private.txt" } },
    { id: "z", type: "file.zip", x: 440, y: 60, params: { filename: "keys.zip" } },
    { id: "out", type: "io.output", x: 680, y: 60, params: { name: "zip", label: "Zip" } },
  ],
  edges: [
    { id: "e1", from: "t1", fromPort: "text", to: "f1", toPort: "text" },
    { id: "e2", from: "t2", fromPort: "text", to: "f2", toPort: "text" },
    { id: "e3", from: "f1", fromPort: "file", to: "z", toPort: "files" },
    { id: "e4", from: "f2", fromPort: "file", to: "z", toPort: "files" },
    { id: "e5", from: "z", fromPort: "zip", to: "out", toPort: "value" },
  ],
};

describe("engine: list ports gather every wire", () => {
  it("zips both files wired into the same Files input", async () => {
    const result = await executeGraph(graph, {});
    const zip = result.outputs.zip as { name: string; bytes: Uint8Array };
    expect(zip.name).toBe("keys.zip");
    const text = new TextDecoder().decode(zip.bytes);
    expect(text).toContain("pub_key.txt");
    expect(text).toContain("private.txt");
    expect(text).toContain("public key contents");
    expect(text).toContain("private key contents");
  });
});
