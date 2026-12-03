import { describe, expect, it } from "vitest";
import {
  parseGraph,
  parsePublishMeta,
} from "@/lib/server/validate";

describe("parsePublishMeta", () => {
  it("accepts and sanitizes a valid payload", () => {
    const result = parsePublishMeta({
      title: "  Invoice builder  ",
      description: "Makes invoices",
      category: "PDF",
      tags: ["invoice", "billing", "invoice", "x"],
      coverUrl: "https://example.com/cover.png",
      visibility: "private",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.title).toBe("Invoice builder");
      expect(result.value.category).toBe("pdf");
      // Duplicate (case-insensitive) and too-short tags are dropped.
      expect(result.value.tags).toEqual(["invoice", "billing"]);
      expect(result.value.visibility).toBe("private");
    }
  });

  it("rejects short titles", () => {
    const result = parsePublishMeta({ title: "ab" });
    expect(result.ok).toBe(false);
  });

  it("rejects non-http cover urls", () => {
    const result = parsePublishMeta({ title: "Valid title", coverUrl: "javascript:alert(1)" });
    expect(result.ok).toBe(false);
  });

  it("falls back to public/other for junk", () => {
    const result = parsePublishMeta({ title: "Valid title", visibility: "yolo" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.visibility).toBe("public");
      expect(result.value.category).toBe("other");
    }
  });

  it("caps tags at 5", () => {
    const result = parsePublishMeta({
      title: "Valid title",
      tags: ["a1", "b2", "c3", "d4", "e5", "f6", "g7"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.tags.length).toBe(5);
  });
});

describe("parseGraph", () => {
  const node = { id: "n1", type: "wf.input", x: 0, y: 0, params: {} };

  it("accepts a minimal graph", () => {
    const result = parseGraph({ nodes: [node], edges: [] });
    expect(result.ok).toBe(true);
  });

  it("rejects missing nodes/edges", () => {
    expect(parseGraph({ nodes: [node] }).ok).toBe(false);
    expect(parseGraph(null).ok).toBe(false);
  });

  it("rejects empty or oversized graphs", () => {
    expect(parseGraph({ nodes: [], edges: [] }).ok).toBe(false);
    const many = Array.from({ length: 201 }, (_, i) => ({
      id: `n${i}`,
      type: "x",
      x: 0,
      y: 0,
      params: {},
    }));
    expect(parseGraph({ nodes: many, edges: [] }).ok).toBe(false);
  });

  it("defaults malformed node fields", () => {
    const result = parseGraph({ nodes: [{ id: "n1", type: "x" }], edges: [] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.nodes[0]?.x).toBe(0);
      expect(result.value.nodes[0]?.params).toEqual({});
    }
  });
});
