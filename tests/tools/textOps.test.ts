import { describe, expect, it } from "vitest";
import { contains, lowercase, split, trim, uppercase } from "@/lib/tools/impl/textOps";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("tools/text.trim", () => {
  it("strips whitespace by default", async () => {
    expect((await run(trim, { text: "  hello  " }, {})).text).toBe("hello");
  });
  it("strips custom characters", async () => {
    expect((await run(trim, { text: "__hi__" }, { chars: "_" })).text).toBe("hi");
  });
});

describe("tools/text.split", () => {
  it("splits on a separator", async () => {
    expect((await run(split, { text: "a,b,c" }, { separator: "," })).list).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
  it("returns the text as a single-item list when separator is empty", async () => {
    expect((await run(split, { text: "abc" }, { separator: "" })).list).toEqual(["abc"]);
  });
});

describe("tools/text.contains", () => {
  it("checks substring presence", async () => {
    expect((await run(contains, { text: "hello world" }, { needle: "world" })).boolean).toBe(
      true
    );
    expect((await run(contains, { text: "hello" }, { needle: "nope" })).boolean).toBe(false);
  });
});

describe("tools/text.lowercase / uppercase", () => {
  it("changes case", async () => {
    expect((await run(lowercase, { text: "Hello" }, {})).text).toBe("hello");
    expect((await run(uppercase, { text: "Hello" }, {})).text).toBe("HELLO");
  });
});
