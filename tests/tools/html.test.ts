import { describe, expect, it } from "vitest";
import { htmlTemplate, htmlPreview, renderVariables } from "@/lib/tools/impl/html";
import { runImpl } from "../helpers/impl";

const run = runImpl;

describe("impl/html · renderVariables", () => {
  it("fills {{key}} placeholders from key = value lines", () => {
    const out = renderVariables(
      "<h1>Invoice {{number}}</h1><p>{{client}}</p>",
      "number = INV-001\nclient = Acme"
    );
    expect(out).toBe("<h1>Invoice INV-001</h1><p>Acme</p>");
  });

  it("accepts a JSON object", () => {
    const out = renderVariables("Hi {{name}}", { name: "Pipr" });
    expect(out).toBe("Hi Pipr");
  });

  it("leaves unknown placeholders intact", () => {
    expect(renderVariables("{{nope}}", "a = b")).toBe("{{nope}}");
  });

  it("replaces repeated placeholders", () => {
    expect(renderVariables("{{x}}-{{x}}", "x = 1")).toBe("1-1");
  });

  it("accepts JSON pasted as text — not just objects", () => {
    const out = renderVariables(
      "{{client}} #{{number}}",
      '{"client": "Acme", "number": "INV-9"}'
    );
    expect(out).toBe("Acme #INV-9");
  });

  it("accepts a JSON array pasted as text", () => {
    expect(renderVariables("Hi {{client}}", '[{"client":"Ada"}]')).toBe("Hi Ada");
  });

  it("accepts a list of key = value lines (wired list input)", () => {
    const out = renderVariables("{{client}}/{{number}}", [
      "client = Ada",
      "number = INV-005",
    ]);
    expect(out).toBe("Ada/INV-005");
  });

  it("merges a list of objects", () => {
    const out = renderVariables("{{client}}/{{number}}", [
      { client: "Ada" },
      { number: "INV-005" },
    ]);
    expect(out).toBe("Ada/INV-005");
  });

  it("stringifies nested objects and arrays as readable JSON", () => {
    expect(renderVariables("{{items}}", { items: [{ a: 1 }] })).toBe(
      '[{"a":1}]'
    );
  });
});

describe("impl/html · resolveVariables", () => {
  it("lets a wired input win over the param", async () => {
    const result = await run(
      htmlTemplate,
      { variables: { client: "From Input" } },
      { html: "<p>{{client}}</p>", variables: "client = From Param" }
    );
    expect(result.html).toBe("<p>From Input</p>");
  });

  it("falls back to the param when the wired input is empty", async () => {
    const result = await run(
      htmlTemplate,
      { variables: "" },
      { html: "<p>{{client}}</p>", variables: "client = From Param" }
    );
    expect(result.html).toBe("<p>From Param</p>");
  });

  it("falls back to the param when the wired input is an empty list", async () => {
    const result = await run(
      htmlTemplate,
      { variables: [] },
      { html: "<p>{{client}}</p>", variables: "client = From Param" }
    );
    expect(result.html).toBe("<p>From Param</p>");
  });
});

describe("tools/html.template", () => {
  it("renders the template with variables", async () => {
    const result = await run(
      htmlTemplate,
      {},
      {
        html: "<p>{{client}}</p>",
        variables: "client = Acme",
      }
    );
    expect(result.html).toBe("<p>Acme</p>");
  });

  it("passes through templates without variables", async () => {
    const result = await run(htmlTemplate, {}, { html: "<p>static</p>", variables: "" });
    expect(result.html).toBe("<p>static</p>");
  });
});

describe("tools/html.preview", () => {
  it("prefers the connected input over the param", async () => {
    const result = await run(
      htmlPreview,
      { html: "<p>from input</p>" },
      { html: "<p>from param</p>" }
    );
    expect(result.html).toBe("<p>from input</p>");
  });

  it("falls back to the param when input is empty", async () => {
    const result = await run(htmlPreview, { html: "" }, { html: "<p>from param</p>" });
    expect(result.html).toBe("<p>from param</p>");
  });
});
