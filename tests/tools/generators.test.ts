import { describe, expect, it } from "vitest";
import { PDFDocument, PDFArray, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import * as gen from "@/lib/tools/impl/generators";
import { runImpl } from "../helpers/impl";

const run = (
  impl: Parameters<typeof runImpl>[0],
  params: Record<string, unknown> = {}
) => runImpl(impl, {}, params);

const toHex = (text: string): string =>
  Array.from(text)
    .map((char) => char.charCodeAt(0).toString(16).padStart(2, "0"))
    .join("");

function contentText(doc: PDFDocument, pageIndex: number): string {
  const page = doc.getPages()[pageIndex];
  const contents = page.node.Contents();
  const refs: unknown[] = [];
  if (contents instanceof PDFArray) {
    for (const ref of contents.asArray()) refs.push(ref);
  } else if (contents) {
    refs.push(contents);
  }
  let text = "";
  for (const ref of refs) {
    const stream = doc.context.lookup(ref as never);
    if (stream instanceof PDFRawStream) {
      const bytes = decodePDFRawStream(stream).decode();
      text += new TextDecoder("latin1").decode(bytes);
    }
  }
  return text;
}

describe("tools/gen.password", () => {
  it("honors the requested length", async () => {
    const result = (await run(gen.password, { length: 24 })) as { text: string };
    expect(result.text).toHaveLength(24);
  });

  it("only uses enabled character groups", async () => {
    const result = (await run(gen.password, {
      length: 32,
      digits: true,
      upper: true,
      lower: true,
      symbols: false,
    })) as { text: string };
    expect(result.text).toMatch(/^[A-Za-z0-9]+$/);
  });

  it("falls back to lowercase when nothing is enabled", async () => {
    const result = (await run(gen.password, { length: 16 })) as { text: string };
    // Fallback alphabet is lowercase without the ambiguous "l".
    expect(result.text).toMatch(/^[a-z]{16}$/);
    expect(result.text).not.toContain("l");
  });

  it("clamps extreme lengths", async () => {
    const short = (await run(gen.password, { length: 1 })) as { text: string };
    const long = (await run(gen.password, { length: 999 })) as { text: string };
    expect(short.text).toHaveLength(4);
    expect(long.text).toHaveLength(128);
  });
});

describe("tools/gen.uuid", () => {
  it("returns a valid v4 UUID", async () => {
    const result = (await run(gen.uuidTool)) as { text: string };
    expect(result.text).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it("returns unique values", async () => {
    const a = (await run(gen.uuidTool)) as { text: string };
    const b = (await run(gen.uuidTool)) as { text: string };
    expect(a.text).not.toBe(b.text);
  });
});

describe("tools/gen.id", () => {
  it("applies the prefix and charset", async () => {
    const result = (await run(gen.id, {
      prefix: "ORD-",
      charset: "0-9",
      length: 6,
    })) as { text: string };
    expect(result.text).toMatch(/^ORD-\d{6}$/);
  });

  it("supports hex charset", async () => {
    const result = (await run(gen.id, { charset: "hex", length: 8 })) as {
      text: string;
    };
    expect(result.text).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("tools/gen.date", () => {
  it("formats the current date with tokens", async () => {
    const result = (await run(gen.date, { format: "YYYY-MM-DD" })) as {
      text: string;
    };
    expect(result.text).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("supports time tokens", async () => {
    const result = (await run(gen.date, { format: "HH:mm" })) as { text: string };
    expect(result.text).toMatch(/^\d{2}:\d{2}$/);
  });

  it("leaves unknown text intact", async () => {
    const result = (await run(gen.date, { format: "Invoice YYYY" })) as {
      text: string;
    };
    expect(result.text).toMatch(/^Invoice \d{4}$/);
  });
});

describe("tools/gen.number", () => {
  it("stays within the requested range", async () => {
    for (let i = 0; i < 20; i++) {
      const result = (await run(gen.randomNumber, { min: 5, max: 10 })) as {
        number: number;
      };
      expect(result.number).toBeGreaterThanOrEqual(5);
      expect(result.number).toBeLessThanOrEqual(10);
    }
  });

  it("defaults to 1..100", async () => {
    const result = (await run(gen.randomNumber, {})) as { number: number };
    expect(result.number).toBeGreaterThanOrEqual(1);
    expect(result.number).toBeLessThanOrEqual(100);
  });

  it("swaps reversed bounds", async () => {
    for (let i = 0; i < 10; i++) {
      const result = (await run(gen.randomNumber, { min: 10, max: 5 })) as {
        number: number;
      };
      expect(result.number).toBeGreaterThanOrEqual(5);
      expect(result.number).toBeLessThanOrEqual(10);
    }
  });
});
