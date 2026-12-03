import { describe, expect, it } from "vitest";
import { first, join, last, length, reverse, sort } from "@/lib/tools/impl/list";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/list.length", () => {
  it("counts items in an array", async () => {
    expect((await run(length, { list: [1, 2, 3] }, {})).number).toBe(3);
    expect((await run(length, {}, {})).number).toBe(0);
  });

  it("counts lines typed into a text field", async () => {
    expect((await run(length, { list: "a\nb\nc" }, {})).number).toBe(3);
    expect((await run(length, { list: "  x  \n\n y" }, {})).number).toBe(2);
    expect((await run(length, { list: "[1,2,3]" }, {})).number).toBe(3);
  });
});

describe("tools/list.first / list.last", () => {
  it("returns the first and last item", async () => {
    expect((await run(first, { list: [10, 20, 30] }, {})).value).toBe(10);
    expect((await run(last, { list: [10, 20, 30] }, {})).value).toBe(30);
    expect((await run(first, {}, {})).value).toBeUndefined();
    expect((await run(last, {}, {})).value).toBeUndefined();
  });
});

describe("tools/list.join", () => {
  it("joins items with a separator", async () => {
    expect((await run(join, { list: ["a", "b", "c"] }, { separator: " · " })).text).toBe(
      "a · b · c"
    );
    expect((await run(join, { list: [1, 2] }, {})).text).toBe("1, 2");
  });

  it("coerces items to text and skips nullish", async () => {
    expect((await run(join, { list: [1, null, "x", undefined] }, {})).text).toBe("1, , x, ");
  });
});

describe("tools/list.reverse", () => {
  it("reverses the order", async () => {
    expect((await run(reverse, { list: [1, 2, 3] }, {})).list).toEqual([3, 2, 1]);
  });
});

describe("tools/list.sort", () => {
  it("sorts numbers ascending", async () => {
    expect((await run(sort, { list: [3, 1, 2] }, { order: "asc" })).list).toEqual([1, 2, 3]);
  });
  it("sorts numbers descending", async () => {
    expect((await run(sort, { list: [1, 3, 2] }, { order: "desc" })).list).toEqual([3, 2, 1]);
  });
  it("sorts strings alphabetically", async () => {
    expect((await run(sort, { list: ["banana", "apple"] }, {})).list).toEqual([
      "apple",
      "banana",
    ]);
  });
});
