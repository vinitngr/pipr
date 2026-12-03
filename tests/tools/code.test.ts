import { describe, expect, it } from "vitest";
import { run as jsRun } from "@/lib/tools/impl/code";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/code.js", () => {
  it("returns an object whose keys become outputs", async () => {
    const result = await run(
      jsRun,
      { a: "hello", b: "world" },
      { code: "return { greeting: inputs.a + ' ' + inputs.b, count: inputs.a.length };" }
    );
    expect(result.greeting).toBe("hello world");
    expect(result.count).toBe(5);
  });

  it("supports the process(inputs) helper", async () => {
    const result = await run(
      jsRun,
      { a: 2, b: 3 },
      {
        code: `
          return process({
            sum: inputs.a + inputs.b,
            product: inputs.a * inputs.b,
          });
        `,
      }
    );
    expect(result.sum).toBe(5);
    expect(result.product).toBe(6);
  });

  it("rejects empty scripts", async () => {
    await expect(run(jsRun, {}, { code: "" })).rejects.toThrow(/Add some code/);
  });

  it("rejects scripts that don't return an object", async () => {
    await expect(run(jsRun, {}, { code: "return 42;" })).rejects.toThrow(
      /must return an object/
    );
  });

  it("rejects scripts that throw", async () => {
    await expect(
      run(jsRun, {}, { code: "throw new Error('boom');" })
    ).rejects.toThrow(/Script error: boom/);
  });

  it("drops undefined output values", async () => {
    const result = await run(
      jsRun,
      {},
      { code: "return { keep: 1, drop: undefined };" }
    );
    expect(result.keep).toBe(1);
    expect(result.drop).toBeUndefined();
  });
});
