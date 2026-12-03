import { describe, expect, it } from "vitest";
import { areTypesCompatible } from "@/lib/engine/compatibility";

describe("engine/compatibility", () => {
  it("accepts exact matches", () => {
    expect(areTypesCompatible("pdf", "pdf")).toBe(true);
    expect(areTypesCompatible("text", "text")).toBe(true);
  });

  it("respects any side", () => {
    expect(areTypesCompatible("any", "pdf")).toBe(true);
    expect(areTypesCompatible("pdf", "any")).toBe(true);
  });

  it("accepts pdf/image into file", () => {
    expect(areTypesCompatible("pdf", "file")).toBe(true);
    expect(areTypesCompatible("image", "file")).toBe(true);
  });

  it("rejects mismatched types", () => {
    expect(areTypesCompatible("pdf", "image")).toBe(false);
    expect(areTypesCompatible("pdf", "json")).toBe(false);
  });

  it("handles lists", () => {
    expect(areTypesCompatible("pdf[]", "pdf[]")).toBe(true);
    expect(areTypesCompatible("pdf[]", "pdf")).toBe(false);
    expect(areTypesCompatible("pdf", "pdf[]")).toBe(true);
  });
});
