import { describe, expect, it } from "vitest";
import {
  base64ToFile,
  defaultNameForMime,
  fileToBase64,
  inferKind,
  inferPortType,
} from "@/lib/tools/impl/convert";
import { bytesToBase64 } from "@/lib/utils/bytes";
import type { BinaryValue } from "@/lib/types";
import { runImpl } from "../helpers/impl";

const run = runImpl;

const sample: BinaryValue = {
  kind: "pdf",
  name: "sample.pdf",
  mime: "application/pdf",
  bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]),
};

describe("convert helpers", () => {
  it("infers kind/port/name from MIME", () => {
    expect(inferKind("application/pdf")).toBe("pdf");
    expect(inferKind("image/png")).toBe("image");
    expect(inferKind("application/json")).toBe("file");
    expect(inferPortType("application/pdf")).toBe("pdf");
    expect(inferPortType("image/webp")).toBe("image");
    expect(inferPortType("application/json")).toBe("file");
    expect(defaultNameForMime("application/pdf")).toBe("file.pdf");
    expect(defaultNameForMime("image/png")).toBe("image.png");
    expect(defaultNameForMime("application/octet-stream")).toBe("file.bin");
  });
});

describe("tools/convert.base64ToFile", () => {
  it("decodes plain base64 with PDF defaults", async () => {
    const encoded = bytesToBase64(sample.bytes);
    const result = await run(base64ToFile, { text: encoded }, {});
    expect(result.file).toMatchObject({
      kind: "pdf",
      name: "file.pdf",
      mime: "application/pdf",
    });
    expect(Array.from(result.file.bytes)).toEqual(Array.from(sample.bytes));
  });

  it("uses a custom filename and MIME type", async () => {
    const encoded = bytesToBase64(sample.bytes);
    const result = await run(
      base64ToFile,
      { text: encoded },
      { mime: "image/png", filename: "logo.png" }
    );
    expect(result.file).toMatchObject({
      kind: "image",
      mime: "image/png",
      name: "logo.png",
    });
  });

  it("honours a data: URL prefix and its MIME", async () => {
    const encoded = bytesToBase64(sample.bytes);
    const dataUrl = `data:image/webp;base64,${encoded}`;
    const result = await run(base64ToFile, { text: dataUrl }, {});
    expect(result.file.kind).toBe("image");
    expect(result.file.mime).toBe("image/webp");
    expect(result.file.name).toBe("image.webp");
    expect(Array.from(result.file.bytes)).toEqual(Array.from(sample.bytes));
  });

  it("rejects empty input", async () => {
    await expect(run(base64ToFile, { text: "" }, {})).rejects.toThrow(/empty/i);
    await expect(run(base64ToFile, { text: "   " }, {})).rejects.toThrow(/empty/i);
  });

  it("rejects malformed base64", async () => {
    await expect(
      run(base64ToFile, { text: "$$$not-base64$$$" }, {})
    ).rejects.toThrow(/Could not decode base64/);
  });

  it("ignores whitespace inside the payload", async () => {
    const encoded = bytesToBase64(sample.bytes);
    const spaced = ` ${encoded.slice(0, 4)}\n${encoded.slice(4)} `;
    const result = await run(base64ToFile, { text: spaced }, {});
    expect(Array.from(result.file.bytes)).toEqual(Array.from(sample.bytes));
  });
});

describe("tools/convert.fileToBase64", () => {
  it("encodes a file as base64", async () => {
    const result = await run(fileToBase64, { file: sample }, {});
    expect(result.text).toBe(bytesToBase64(sample.bytes));
  });

  it("prefixes with data: URL when requested", async () => {
    const result = await run(fileToBase64, { file: sample }, { dataUrl: true });
    expect(result.text.startsWith("data:application/pdf;base64,")).toBe(true);
    const payload = result.text.slice("data:application/pdf;base64,".length);
    expect(payload).toBe(bytesToBase64(sample.bytes));
  });

  it("falls back to application/octet-stream when MIME is missing", async () => {
    const blank: BinaryValue = { ...sample, mime: "" };
    const result = await run(fileToBase64, { file: blank }, { dataUrl: true });
    expect(result.text.startsWith("data:application/octet-stream;base64,")).toBe(true);
  });

  it("requires a file input", async () => {
    await expect(run(fileToBase64, {}, {})).rejects.toThrow(/file/i);
    await expect(
      run(fileToBase64, { file: "not a file" as never }, {})
    ).rejects.toThrow(/file/i);
  });
});

describe("convert roundtrip", () => {
  it("bytes → base64 → bytes round-trips", async () => {
    const encoded = (await run(fileToBase64, { file: sample }, {})).text;
    const decoded = await run(base64ToFile, { text: encoded }, { mime: sample.mime });
    expect(Array.from(decoded.file.bytes)).toEqual(Array.from(sample.bytes));
    expect(decoded.file.kind).toBe(sample.kind);
  });
});
