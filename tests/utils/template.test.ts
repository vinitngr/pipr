import { describe, expect, it } from "vitest";
import { renderTemplate, getPath } from "@/lib/utils/template";

describe("utils/template", () => {
  it("interpolates simple paths", () => {
    expect(renderTemplate("Hello {name}", { name: "Pipr" })).toBe("Hello Pipr");
  });

  it("supports nested paths and built-ins", () => {
    const fixed = new Date("2024-05-01T00:00:00Z");
    const result = renderTemplate(
      "{a.b.c} {date}",
      { a: { b: { c: "ok" } } },
      { now: fixed }
    );
    const pad = (n: number) => String(n).padStart(2, "0");
    const expectedDate = `${fixed.getFullYear()}-${pad(fixed.getMonth() + 1)}-${pad(fixed.getDate())}`;
    expect(result).toBe(`ok ${expectedDate}`);
  });

  it("reads paths", () => {
    expect(getPath({ a: { b: [1, 2] } }, "a.b[0]")).toBe(1);
  });

  it("handles binaries with size path", () => {
    const text = renderTemplate(
      "{file.size}",
      { file: { name: "x", kind: "file", mime: "y", bytes: new Uint8Array(5) } }
    );
    expect(text).toBe("5");
  });

  it("leaves unknown tokens intact", () => {
    expect(renderTemplate("{missing}", {})).toBe("{missing}");
  });

  it("supports double-brace tokens the same as single", () => {
    expect(renderTemplate("myname-{{a}}", { a: "report" })).toBe("myname-report");
    expect(renderTemplate("myname-{a}", { a: "report" })).toBe("myname-report");
    expect(renderTemplate("{{missing}}", {})).toBe("{{missing}}");
  });
});
