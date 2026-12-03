import { describe, expect, it } from "vitest";
import * as text from "@/lib/tools/impl/text";
import type { Value } from "@/lib/types";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/text.template", () => {
  it("renders {a} {b} placeholders from inputs", async () => {
    const result = await run(
      text.template,
      { a: "Acme", b: 42 },
      { template: "Hello {a} — {b} items" }
    );
    expect(result.text).toBe("Hello Acme — 42 items");
  });

  it("supports nested paths and built-ins", async () => {
    const result = await run(
      text.template,
      { a: { pages: 7 } },
      { template: "{a.pages} pages on {date}" }
    );
    expect(result.text).toMatch(/^7 pages on \d{4}-\d{2}-\d{2}$/);
  });

  it("leaves unknown placeholders untouched", async () => {
    const result = await run(text.template, { a: "x" }, { template: "{nope}" });
    expect(result.text).toBe("{nope}");
  });

  it("works with six inputs", async () => {
    const result = await run(
      text.template,
      { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 },
      { template: "{a}{b}{c}{d}{e}{f}" }
    );
    expect(result.text).toBe("123456");
  });
});

describe("tools/text.replace", () => {
  it("replaces plain text", async () => {
    const result = await run(
      text.replace,
      { text: "one two one" },
      { find: "one", replace: "1" }
    );
    expect(result.text).toBe("1 two 1");
  });

  it("supports regex mode", async () => {
    const result = await run(
      text.replace,
      { text: "aaa bbb" },
      { find: "a+", replace: "x", regex: true }
    );
    expect(result.text).toBe("x bbb");
  });

  it("returns the source when find is empty", async () => {
    const result = await run(text.replace, { text: "same" }, {});
    expect(result.text).toBe("same");
  });
});

describe("tools/text.case", () => {
  it("changes case by mode", async () => {
    expect((await run(text.changeCase, { text: "hello world" }, { mode: "upper" })).text).toBe("HELLO WORLD");
    expect((await run(text.changeCase, { text: "HELLO WORLD" }, { mode: "lower" })).text).toBe("hello world");
    expect((await run(text.changeCase, { text: "hello world" }, { mode: "title" })).text).toBe("Hello World");
  });

  it("slugifies by default", async () => {
    const result = await run(text.changeCase, { text: "Hello, World! 2024" }, {});
    expect(result.text).toBe("hello-world-2024");
  });
});

describe("tools/data.hash", () => {
  it("hashes text deterministically", async () => {
    const a = await run(text.hash, { data: "pipr" }, { algorithm: "SHA-256" });
    const b = await run(text.hash, { data: "pipr" }, { algorithm: "SHA-256" });
    expect(a.text).toBe(b.text);
    expect(a.text).toMatch(/^[0-9a-f]{64}$/);
  });

  it("hashes binary bytes", async () => {
    const file = {
      kind: "file",
      name: "a.txt",
      mime: "text/plain",
      bytes: new TextEncoder().encode("pipr"),
    } as unknown as Value;
    const result = await run(text.hash, { data: file }, {});
    expect(result.text).toMatch(/^[0-9a-f]{64}$/);
  });

  it("supports SHA-1 and SHA-512 lengths", async () => {
    expect((await run(text.hash, { data: "x" }, { algorithm: "SHA-1" })).text).toHaveLength(40);
    expect((await run(text.hash, { data: "x" }, { algorithm: "SHA-512" })).text).toHaveLength(128);
  });
});

describe("tools/json.get", () => {
  it("reads a top-level field", async () => {
    const result = await run(text.jsonGet, { json: { pages: 5 } }, { path: "pages" });
    expect(result.value).toBe(5);
  });

  it("reads nested paths and array indexes", async () => {
    const result = await run(
      text.jsonGet,
      { json: { items: [{ name: "first" }] } },
      { path: "items[0].name" }
    );
    expect(result.value).toBe("first");
  });

  it("parses JSON text input", async () => {
    const result = await run(text.jsonGet, { json: '{"total":12}' }, { path: "total" });
    expect(result.value).toBe(12);
  });

  it("returns null for missing paths", async () => {
    const result = await run(text.jsonGet, { json: {} }, { path: "missing" });
    expect(result.value).toBeNull();
  });

  it("parses JSON text wrapped in a markdown fence", async () => {
    const result = await run(
      text.jsonGet,
      { json: '```json\n{"title":"The Door","content":"Once"}\n```' },
      { path: "title" }
    );
    expect(result.value).toBe("The Door");
  });
});

describe("tools/json.build", () => {
  it("builds an object from the keys param", async () => {
    const result = await run(
      text.jsonBuild,
      { a: "Acme", b: "$1,200.00" },
      { keys: "client,total" }
    );
    expect(result.json).toEqual({ client: "Acme", total: "$1,200.00" });
  });

  it("uses a,b,c,d,e,f keys by default", async () => {
    const result = await run(text.jsonBuild, { a: 1, c: 3 }, {});
    expect(result.json).toEqual({ a: 1, c: 3 });
  });

  it("describes binaries by name and size", async () => {
    const file = {
      kind: "pdf",
      name: "doc.pdf",
      mime: "application/pdf",
      bytes: new Uint8Array(10),
    } as unknown as Value;
    const result = await run(text.jsonBuild, { a: file }, { keys: "doc" });
    expect(result.json).toEqual({ doc: { name: "doc.pdf", bytes: 10 } });
  });
});
