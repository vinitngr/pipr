import { describe, expect, it } from "vitest";
import {
  asText,
  baseType,
  isBinary,
  isListType,
  normalizeOutputs,
  parseJsonField,
  summarize,
} from "@/lib/engine/values";

describe("engine/values", () => {
  it("classifies binaries", () => {
    expect(
      isBinary({ kind: "pdf", name: "x.pdf", mime: "application/pdf", bytes: new Uint8Array() })
    ).toBe(true);
    expect(isBinary({ kind: "pdf", name: "x", mime: "y", bytes: 1 as unknown })).toBe(false);
    expect(isBinary("not")).toBe(false);
  });

  it("handles list types", () => {
    expect(isListType("pdf[]")).toBe(true);
    expect(isListType("pdf")).toBe(false);
    expect(baseType("pdf[]")).toBe("pdf");
  });

  it("summarizes values", () => {
    expect(summarize(undefined)).toBe("—");
    expect(summarize([1, 2])).toBe("2 items");
    expect(summarize({ kind: "pdf", name: "a.pdf", mime: "x", bytes: new Uint8Array(8) })).toBe(
      "a.pdf · 8 bytes"
    );
  });

  it("stringifies", () => {
    expect(asText({ a: 1 })).toBe("{\n  \"a\": 1\n}");
  });

  it("parses JSON when possible", () => {
    expect(parseJsonField('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonField("plain")).toBe("plain");
  });

  it("normalizes outputs", () => {
    expect(normalizeOutputs({ a: 1, b: undefined })).toEqual({ a: 1 });
  });
});
