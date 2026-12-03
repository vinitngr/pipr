import { describe, expect, it } from "vitest";
import { constBoolean, constNumber, constText, ioInput, ioOutput } from "@/lib/tools/impl/io";
import type { ToolContext } from "@/lib/tools/types";
import type { Value } from "@/lib/types";
import { makePdf } from "../helpers/pdf";

const context = (extInputs: Record<string, Value> = {}): ToolContext => ({ extInputs });

const run = (
  inputs: Record<string, unknown>,
  params: Record<string, unknown>,
  ctx: ToolContext = context()
) => ioInput(inputs as never, params as never, ctx);

describe("tools/io.input", () => {
  it("passes through a provided value by name", async () => {
    const pdf = await makePdf(1, "doc");
    const result = await run({}, { name: "invoice" }, context({ invoice: pdf }));
    expect(result.value).toEqual(pdf);
  });

  it("uses the text default when nothing is connected", async () => {
    const result = await run({}, { name: "client", valueType: "text", default: "Acme" });
    expect(result.value).toBe("Acme");
  });

  it("coerces number defaults", async () => {
    const result = await run({}, { name: "total", valueType: "number", default: "42" });
    expect(result.value).toBe(42);
  });

  it("coerces boolean defaults", async () => {
    expect(
      (await run({}, { name: "flag", valueType: "boolean", default: "true" })).value
    ).toBe(true);
    expect(
      (await run({}, { name: "flag", valueType: "boolean", default: "" })).value
    ).toBe(false);
  });

  it("wraps single values into lists for list types", async () => {
    const pdf = await makePdf(1, "doc");
    const result = await run(
      {},
      { name: "docs", valueType: "pdf[]" },
      context({ docs: pdf })
    );
    expect(Array.isArray(result.value)).toBe(true);
  });

  it("throws when a required value is missing", async () => {
    await expect(run({}, { name: "invoice", label: "Invoice", valueType: "pdf" })).rejects.toThrow(
      /was not provided/i
    );
  });

  it("throws for invalid JSON defaults", async () => {
    await expect(
      run({}, { name: "data", valueType: "json", default: "{bad json" })
    ).rejects.toThrow(/invalid json default/i);
  });
});

describe("tools/io.output", () => {
  it("passes its input through as value", async () => {
    expect((await ioOutput({ value: 42 })).value).toBe(42);
  });
});

describe("tools/const.*", () => {
  it("text constant returns the raw text", async () => {
    expect((await constText({}, { value: "hello" })).text).toBe("hello");
  });

  it("number constant coerces to a number", async () => {
    expect((await constNumber({}, { value: "7" })).number).toBe(7);
  });

  it("boolean constant understands true", async () => {
    expect((await constBoolean({}, { value: true })).boolean).toBe(true);
    expect((await constBoolean({}, { value: "true" })).boolean).toBe(true);
    expect((await constBoolean({}, { value: false })).boolean).toBe(false);
  });
});
