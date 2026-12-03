import { describe, expect, it } from "vitest";
import { parse, stringify } from "@/lib/tools/impl/json";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/json.stringify", () => {
  it("stringifies a plain object", async () => {
    const result = await run(stringify, { value: { a: 1, b: "hi" } }, {});
    expect(result.text).toBe('{"a":1,"b":"hi"}');
  });

  it("supports indent", async () => {
    const result = await run(stringify, { value: { a: 1 } }, { indent: 2 });
    expect(result.text).toBe('{\n  "a": 1\n}');
  });

  it("replaces undefined with null", async () => {
    const result = await run(stringify, { value: { a: undefined } }, {});
    expect(result.text).toBe('{"a":null}');
  });
});

describe("tools/json.parse", () => {
  it("parses a JSON string", async () => {
    const result = await run(parse, { text: '{"a":1,"b":[2,3]}' }, {});
    expect(result.json).toEqual({ a: 1, b: [2, 3] });
  });

  it("passes non-string values through", async () => {
    const result = await run(parse, { text: 42 as never }, {});
    expect(result.json).toBe(42);
  });

  it("rejects malformed JSON with a helpful excerpt", async () => {
    await expect(run(parse, { text: "not json" }, {})).rejects.toThrow(
      /Could not parse JSON/
    );
  });

  it("parses JSON wrapped in a markdown code fence", async () => {
    const result = await run(
      parse,
      { text: '```json\n{"a":1,"b":[2,3]}\n```' },
      {}
    );
    expect(result.json).toEqual({ a: 1, b: [2, 3] });
  });

  it("parses JSON wrapped in a plain ``` fence", async () => {
    const result = await run(parse, { text: '```\n{"ok":true}\n```' }, {});
    expect(result.json).toEqual({ ok: true });
  });
});
