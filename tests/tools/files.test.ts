import { describe, expect, it } from "vitest";
import * as files from "@/lib/tools/impl/files";
import type { BinaryValue } from "@/lib/types";
import { runImpl } from "../helpers/impl";

const run = runImpl;

const file = (name: string, content = name): BinaryValue => ({
  kind: name.endsWith(".pdf") ? "pdf" : "file",
  name,
  mime: name.endsWith(".pdf") ? "application/pdf" : "application/octet-stream",
  bytes: new TextEncoder().encode(content),
});

describe("tools/file.rename", () => {
  it("applies the pattern and keeps the extension", async () => {
    const result = await run(
      files.rename,
      { file: file("report.pdf", "%PDF") },
      { pattern: "{name}-final" }
    );
    expect((result.file as BinaryValue).name).toBe("report-final.pdf");
  });

  it("supports {date} and an extra value {a}", async () => {
    const result = await run(
      files.rename,
      { file: file("invoice.pdf", "%PDF"), a: "ACME" },
      { pattern: "{a}-{name}" }
    );
    expect((result.file as BinaryValue).name).toBe("ACME-invoice.pdf");
  });

  it("requires a file input", async () => {
    await expect(run(files.rename, {}, {})).rejects.toThrow(/expected a file/i);
  });
});

describe("tools/file.textFile", () => {
  it("wraps text into a .txt file", async () => {
    const result = await run(files.textFile, { text: "hello" }, { filename: "notes.txt" });
    const out = result.file as BinaryValue;
    expect(out.name).toBe("notes.txt");
    expect(out.mime).toBe("text/plain");
    expect(new TextDecoder().decode(out.bytes)).toBe("hello");
  });
});

describe("tools/file.zip", () => {
  it("bundles binaries and text into one zip", async () => {
    const result = await run(
      files.zip,
      { files: [file("a.pdf", "%PDF"), "plain text"] },
      { filename: "bundle.zip" }
    );
    const zip = result.zip as BinaryValue;
    expect(zip.name).toBe("bundle.zip");
    expect(zip.mime).toBe("application/zip");
    // zip local file header magic
    expect(zip.bytes[0]).toBe(0x50);
    expect(zip.bytes[1]).toBe(0x4b);
  });

  it("throws when there is nothing to zip", async () => {
    await expect(run(files.zip, { files: [] }, {})).rejects.toThrow(
      /nothing to zip/i
    );
  });
});

describe("tools/list.pick", () => {
  it("picks by 1-based position", async () => {
    const result = await run(files.pick, { items: ["a", "b", "c"] }, { index: 2 });
    expect(result.item).toBe("b");
  });

  it("supports negative positions from the end", async () => {
    const result = await run(files.pick, { items: ["a", "b", "c"] }, { index: -1 });
    expect(result.item).toBe("c");
  });

  it("throws for an out-of-range position", async () => {
    await expect(
      run(files.pick, { items: ["a"] }, { index: 5 })
    ).rejects.toThrow(/no item at position/i);
  });

  it("picks from typed lines and JSON arrays", async () => {
    expect((await run(files.pick, { items: "x\ny\nz" }, { index: 3 })).item).toBe("z");
    expect((await run(files.pick, { items: '["p","q"]' }, { index: 2 })).item).toBe("q");
  });
});

describe("tools/list.count", () => {
  it("counts list items", async () => {
    expect((await run(files.count, { items: [1, 2, 3] }, {})).count).toBe(3);
  });

  it("counts typed lines, not string blobs", async () => {
    expect((await run(files.count, { items: "a\nb" }, {})).count).toBe(2);
    expect((await run(files.count, { items: "text" }, {})).count).toBe(1);
    expect((await run(files.count, {}, {})).count).toBe(0);
  });
});
