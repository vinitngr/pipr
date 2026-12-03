import { describe, expect, it } from "vitest";
import { format, now } from "@/lib/tools/impl/date";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/date.now", () => {
  it("returns iso, ms and a human string", async () => {
    const result = await run(now, {}, {});
    expect(typeof result.iso).toBe("string");
    expect(new Date(result.iso).getTime()).toBe(result.ms);
    expect(result.text).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });
});

describe("tools/date.format", () => {
  it("formats ISO", async () => {
    const result = await run(format, { date: "2025-01-15T10:30:00.000Z" }, { format: "iso" });
    expect(result.text).toBe("2025-01-15T10:30:00.000Z");
  });
  it("formats date only", async () => {
    const result = await run(format, { date: "2025-01-15T10:30:00.000Z" }, { format: "date" });
    expect(result.text).toMatch(/^2025-01-15$/);
  });
  it("accepts numeric epoch", async () => {
    const result = await run(format, { date: 1736941800000 }, { format: "iso" });
    expect(result.text).toBe("2025-01-15T11:50:00.000Z");
  });
});
