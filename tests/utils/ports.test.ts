import { describe, expect, it } from "vitest";
import {
  baseType,
  isBinaryPort,
  isListPort,
  portTypeLabel,
} from "@/lib/utils/ports";

describe("utils/ports", () => {
  it("labels types", () => {
    expect(portTypeLabel("pdf")).toBe("PDF");
    expect(portTypeLabel("pdf[]")).toBe("PDF list");
    expect(portTypeLabel("image")).toBe("Image");
    expect(portTypeLabel("text")).toBe("Text");
    expect(portTypeLabel("unknown[]")).toBe("Value list");
  });

  it("detects lists and binaries", () => {
    expect(isListPort("pdf[]")).toBe(true);
    expect(isListPort("pdf")).toBe(false);
    expect(isBinaryPort("pdf")).toBe(true);
    expect(isBinaryPort("text")).toBe(false);
    expect(baseType("pdf[]")).toBe("pdf");
  });
});
