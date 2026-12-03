import { describe, expect, it } from "vitest";
import {
  evenPageIndices,
  indicesToRanges,
  oddPageIndices,
  parseRanges,
} from "@/lib/utils/ranges";

describe("utils/ranges", () => {
  it("parses simple ranges", () => {
    expect(parseRanges("1-3", 5)).toEqual([0, 1, 2]);
    expect(parseRanges("5", 10)).toEqual([4]);
    expect(parseRanges("-1", 5)).toEqual([4]);
    expect(parseRanges("last", 5)).toEqual([4]);
    expect(parseRanges("2, 4", 5)).toEqual([1, 3]);
  });

  it("returns all on empty", () => {
    expect(parseRanges("", 3)).toEqual([0, 1, 2]);
    expect(parseRanges("", 3, { allowEmptyAll: false })).toEqual([]);
  });

  it("compresses indices", () => {
    expect(indicesToRanges([0, 1, 2])).toBe("1-3");
    expect(indicesToRanges([0, 2])).toBe("1, 3");
    expect(indicesToRanges([0, 1, 3])).toBe("1, 2, 4");
  });

  it("finds odd/even", () => {
    expect(oddPageIndices(5)).toEqual([0, 2, 4]);
    expect(evenPageIndices(5)).toEqual([1, 3]);
  });

  it("rejects out of range", () => {
    expect(() => parseRanges("10", 5)).toThrow();
  });
});
