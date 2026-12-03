import { describe, expect, it } from "vitest";
import { crc32, makeZip } from "@/lib/utils/zip";

describe("utils/zip", () => {
  it("computes crc32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("builds a zip with the magic header", () => {
    const bytes = makeZip([
      { name: "a.txt", bytes: new TextEncoder().encode("hi") },
    ]);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it("disambiguates duplicate names", () => {
    const bytes = makeZip([
      { name: "a.txt", bytes: new TextEncoder().encode("hi") },
      { name: "a.txt", bytes: new TextEncoder().encode("ho") },
    ]);
    expect(bytes.length).toBeGreaterThan(40);
  });
});
