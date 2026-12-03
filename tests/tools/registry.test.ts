import { describe, expect, it } from "vitest";
import { listAllManifests, listManifests } from "@/lib/tools/registry";
import { CATEGORIES } from "@/lib/tools/categories";

describe("tools/registry", () => {
  it("lists core tools by category", () => {
    const manifests = listManifests();
    expect(manifests.length).toBeGreaterThan(10);
    for (const category of CATEGORIES) {
      const items = manifests.filter((m) => m.category === category.id);
      // Editor-only categories (io, constants, math nodes) hold primitives,
      // which are intentionally absent from the public tools list.
      if (!category.hidden && category.id !== "math") {
        expect(items.length).toBeGreaterThan(0);
      }
    }
  });

  it("exposes all manifests including hidden primitives", () => {
    const all = listAllManifests();
    expect(all.length).toBeGreaterThanOrEqual(listManifests().length);
    for (const category of CATEGORIES) {
      const items = all.filter((m) => m.category === category.id);
      expect(items.length).toBeGreaterThan(0);
    }
  });

  it("hides primitives from the public tools list", () => {
    const publicIds = new Set(listManifests().map((m) => m.id));
    for (const id of ["io.input", "io.output", "const.text", "math.calculate", "object.remap"]) {
      expect(publicIds.has(id)).toBe(false);
    }
    const all = new Set(listAllManifests().map((m) => m.id));
    for (const id of ["io.input", "io.output", "const.text", "math.calculate", "object.remap"]) {
      expect(all.has(id)).toBe(true);
    }
  });
});
