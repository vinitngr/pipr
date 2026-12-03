import { describe, expect, it } from "vitest";
import * as files from "@/lib/tools/impl/files";
import * as text from "@/lib/tools/impl/text";
import type { BinaryValue } from "@/lib/types";
import { listFromValue } from "@/lib/engine/values";
import { runImpl } from "../helpers/impl";

const run = runImpl;

const textFileOf = (name: string, content: string): BinaryValue => ({
  kind: "file",
  name,
  mime: "text/plain",
  bytes: new TextEncoder().encode(content),
});

describe("tools/file.readText", () => {
  it("reads bytes back as text (inverse of textFile)", async () => {
    const made = await run(files.textFile, { text: "hello pipr" }, { filename: "note.txt" });
    const read = await run(files.readText, { file: made.file });
    expect(read.text).toBe("hello pipr");
    expect(read.size).toBe(10);
  });

  it("refuses to run without a file", async () => {
    await expect(run(files.readText, {})).rejects.toThrow("Connect a file to read");
  });
});

describe("tools/file.info", () => {
  it("breaks a file into name, stem, extension, type and size", async () => {
    const info = await run(files.fileInfo, {
      file: textFileOf("invoice-2024.PDF", "x"),
    });
    expect(info.name).toBe("invoice-2024.PDF");
    expect(info.stem).toBe("invoice-2024");
    expect(info.ext).toBe("pdf");
    expect(info.mime).toBe("text/plain");
    expect(info.size).toBe(1);
  });

  it("handles files without an extension", async () => {
    const info = await run(files.fileInfo, { file: textFileOf("README", "x") });
    expect(info.stem).toBe("README");
    expect(info.ext).toBe("");
  });
});

describe("tools/list.slice", () => {
  const items = ["a", "b", "c", "d", "e"];

  it("takes the first N and returns the rest", async () => {
    const result = await run(text.listSlice, { items }, { start: 0, count: 2 });
    expect(listFromValue(result.items)).toEqual(["a", "b"]);
    expect(listFromValue(result.rest)).toEqual(["c", "d", "e"]);
  });

  it("takes a middle window", async () => {
    const result = await run(text.listSlice, { items }, { start: 2, count: 2 });
    expect(listFromValue(result.items)).toEqual(["c", "d"]);
    expect(listFromValue(result.rest)).toEqual(["a", "b", "e"]);
  });

  it("count below zero takes everything to the end", async () => {
    const result = await run(text.listSlice, { items }, { start: 2, count: -1 });
    expect(listFromValue(result.items)).toEqual(["c", "d", "e"]);
    expect(listFromValue(result.rest)).toEqual([]);
  });

  it("taking nothing leaves the whole list in rest", async () => {
    const result = await run(text.listSlice, { items }, { start: 3, count: 0 });
    expect(listFromValue(result.items)).toEqual([]);
    expect(listFromValue(result.rest)).toEqual(items);
  });
});

describe("tools/list.contains", () => {
  it("finds a value and its index", async () => {
    const result = await run(text.listContains, {
      items: ["alpha", "beta"],
      value: "beta",
    });
    expect(result.has).toBe(true);
    expect(result.index).toBe(1);
  });

  it("matches text inside items (contains mode)", async () => {
    const result = await run(
      text.listContains,
      { items: ["vinit nagar"], value: "vinit" },
      { match: "Contains" }
    );
    expect(result.has).toBe(true);
    expect(result.index).toBe(0);
  });

  it("ignores case when asked", async () => {
    const result = await run(
      text.listContains,
      { items: ["Ada"], value: "ada" },
      { match: "Contains", ignoreCase: true }
    );
    expect(result.has).toBe(true);
  });

  it("reports missing values honestly", async () => {
    const result = await run(text.listContains, {
      items: ["alpha"],
      value: "gamma",
    });
    expect(result.has).toBe(false);
    expect(result.index).toBe(-1);
  });
});

describe("tools/list.unique", () => {
  it("dedupes while keeping order and the first occurrence", async () => {
    const result = await run(text.listUnique, { items: ["b", "a", "b", "c", "a"] });
    expect(listFromValue(result.items)).toEqual(["b", "a", "c"]);
  });
});

describe("tools/text.uri", () => {
  it("encodes query values safely", async () => {
    const result = await run(text.uri, { text: "a b&c=d" }, { mode: "Encode" });
    expect(result.text).toBe("a%20b%26c%3Dd");
  });

  it("decodes back", async () => {
    const result = await run(
      text.uri,
      { text: "a%20b%26c%3Dd" },
      { mode: "Decode" }
    );
    expect(result.text).toBe("a b&c=d");
  });

  it("throws honestly on malformed escapes", async () => {
    await expect(
      run(text.uri, { text: "%zz" }, { mode: "Decode" })
    ).rejects.toThrow();
  });
});

describe("tools/text.pad", () => {
  it("zero-pads numbers to a fixed width", async () => {
    const result = await run(text.pad, { text: "42" }, { width: 5, char: "0" });
    expect(result.text).toBe("00042");
  });

  it("pads at the end and leaves longer text untouched", async () => {
    const end = await run(text.pad, { text: "a" }, { width: 3, char: "-", side: "End" });
    expect(end.text).toBe("a--");
    const long = await run(text.pad, { text: "abcdef" }, { width: 3 });
    expect(long.text).toBe("abcdef");
  });
});

describe("tools/json.merge", () => {
  it("merges two objects with b winning", async () => {
    const result = await run(text.jsonMerge, {
      a: { name: "Ada", role: "admin" },
      b: { role: "editor", extra: true },
    });
    expect(result.merged).toEqual({ name: "Ada", role: "editor", extra: true });
  });

  it("accepts JSON text as well as objects", async () => {
    const result = await run(text.jsonMerge, {
      a: '{"x":1}',
      b: '{"y":2}',
    });
    expect(result.merged).toEqual({ x: 1, y: 2 });
  });

  it("throws honestly on invalid JSON text", async () => {
    await expect(
      run(text.jsonMerge, { a: "{not json" })
    ).rejects.toThrow("Input a is not a JSON object");
  });
});
