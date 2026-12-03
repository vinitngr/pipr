import { describe, expect, it } from "vitest";
import { parseMapping, remap } from "@/lib/tools/impl/remap";
import { getManifest } from "@/lib/tools/registry";

const run = (
  inputs: Record<string, unknown>,
  params: Record<string, unknown>
) => remap(inputs as never, params as never, {} as never);

describe("impl/remap · parseMapping", () => {
  it("parses =, -> and : separators", () => {
    expect(parseMapping("a = b\n c -> d \n e : f")).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e", "f"],
    ]);
  });

  it("ignores junk lines and comments", () => {
    expect(parseMapping("hello\n# not a map\nx = y")).toEqual([["x", "y"]]);
  });
});

describe("tools/object.remap", () => {
  it("renames matching keys and keeps unknown ones", async () => {
    const result = await run(
      { json: { invoice_no: "INV-1", total: 12 } },
      { mapping: "invoice_no = number" }
    );
    expect(result.json).toEqual({ number: "INV-1", total: 12 });
  });

  it("accepts JSON text", async () => {
    const result = await run(
      { json: '{"a":1,"b":2}' },
      { mapping: "a = alpha\nb = beta" }
    );
    expect(result.json).toEqual({ alpha: 1, beta: 2 });
  });

  it("wraps a single value under the first target name", async () => {
    const result = await run({ value: "$1,200.00" }, { mapping: "x = total" });
    expect(result.json).toEqual({ total: "$1,200.00" });
  });

  it("throws without a mapping", async () => {
    await expect(run({ json: { a: 1 } }, { mapping: "" })).rejects.toThrow(
      /at least one mapping/i
    );
  });

  it("throws for non-object JSON", async () => {
    await expect(run({ json: "[1,2]" }, { mapping: "a = b" })).rejects.toThrow(
      /json object/i
    );
  });

  it("is registered as a hidden primitive", () => {
    const manifest = getManifest("object.remap");
    expect(manifest?.hidden).toBe(true);
    expect(manifest?.category).toBe("text");
  });
});
