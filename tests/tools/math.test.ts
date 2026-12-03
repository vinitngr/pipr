import { describe, expect, it } from "vitest";
import { evaluateMath, MATH_FUNCTIONS } from "@/lib/utils/math";
import { calculate } from "@/lib/tools/impl/math";
import { getManifest } from "@/lib/tools/registry";
import type { PortDef } from "@/lib/types";

const run = (
  inputs: Record<string, unknown>,
  params: Record<string, unknown>
) => calculate(inputs as never, params as never, {} as never);

describe("utils/math · evaluateMath", () => {
  it("evaluates arithmetic with correct precedence", () => {
    expect(evaluateMath("1 + 2 * 3")).toBe(7);
    expect(evaluateMath("(1 + 2) * 3")).toBe(9);
    expect(evaluateMath("2 ** 3 ^ 1".replace("**", "^"))).toBe(8);
    expect(evaluateMath("10 - 4 - 3")).toBe(3);
    expect(evaluateMath("-5 + 3")).toBe(-2);
    expect(evaluateMath("2 ^ 3 ^ 2")).toBe(512);
  });

  it("supports decimals and percent", () => {
    expect(evaluateMath("1.5 * 2")).toBe(3);
    expect(evaluateMath("10 % 3")).toBe(1);
  });

  it("substitutes variables", () => {
    expect(evaluateMath("a + b", { a: 2, b: 40 })).toBe(42);
    expect(evaluateMath("a * b - a", { a: 6, b: 7 })).toBe(36);
  });

  it("supports helper functions", () => {
    expect(evaluateMath("min(3, 1, 2)")).toBe(1);
    expect(evaluateMath("max(3, 1, 2)")).toBe(3);
    expect(evaluateMath("round(3.14159, 2)")).toBe(3.14);
    expect(evaluateMath("floor(2.9)")).toBe(2);
    expect(evaluateMath("ceil(2.1)")).toBe(3);
    expect(evaluateMath("abs(0 - 5)")).toBe(5);
    expect(evaluateMath("sqrt(16)")).toBe(4);
    expect(evaluateMath("pow(2, 10)")).toBe(1024);
  });

  it("rejects invalid expressions with readable errors", () => {
    expect(() => evaluateMath("")).toThrow(/empty/i);
    expect(() => evaluateMath("a +")).toThrow();
    expect(() => evaluateMath("unknownVar + 1")).toThrow(/unknown variable/i);
    expect(() => evaluateMath("foo(1)")).toThrow(/unknown function/i);
    expect(() => evaluateMath("1 / 0")).toThrow(/division by zero/i);
    expect(() => evaluateMath("5 % 0")).toThrow(/modulo by zero/i);
    expect(() => evaluateMath("1 + 2 3")).toThrow(/extra input/i);
    expect(() => evaluateMath("sqrt(0 - 4)")).toThrow(/negative/i);
  });
});

describe("tools/math.calculate", () => {
  it("manifest is registered as a hidden primitive", () => {
    const manifest = getManifest("math.calculate");
    expect(manifest?.hidden).toBe(true);
    const outputs = manifest?.outputs as PortDef[] | undefined;
    expect(outputs?.[0]?.type).toBe("number");
    expect(MATH_FUNCTIONS.length).toBeGreaterThan(5);
  });

  it("computes a + b from connected inputs", async () => {
    const result = await run({ a: 12, b: 30 }, { expression: "a + b" });
    expect(result.number).toBe(42);
  });

  it("coerces numeric strings from upstream nodes", async () => {
    const result = await run({ a: "6", b: 7 }, { expression: "a * b" });
    expect(result.number).toBe(42);
  });

  it("handles unused inputs and constants", async () => {
    const result = await run({ a: 5 }, { expression: "a * 2 + 1" });
    expect(result.number).toBe(11);
  });

  it("throws for non-numeric inputs", async () => {
    await expect(run({ a: "hello" }, { expression: "a + 1" })).rejects.toThrow(
      /must be a number/
    );
  });

  it("throws for a list input", async () => {
    await expect(run({ a: [1, 2] }, { expression: "a + 1" })).rejects.toThrow(
      /single number/
    );
  });

  it("throws when the expression is missing", async () => {
    await expect(run({ a: 1 }, { expression: "" })).rejects.toThrow(
      /add an expression/i
    );
  });

  it("supports up to six inputs", async () => {
    const result = await run(
      { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 },
      { expression: "a + b + c + d + e + f" }
    );
    expect(result.number).toBe(21);
  });
});
