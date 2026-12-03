import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import * as pdf from "@/lib/tools/impl/pdf";
import { runImpl } from "../helpers/impl";
import { makePdf, pageCount, pageOrder } from "../helpers/pdf";

const run = runImpl;

describe("tools/pdf · merge", () => {
  it("joins documents in order", async () => {
    const a = await makePdf(2, "a");
    const b = await makePdf(1, "b");
    const result = await run(pdf.merge, { pdfs: [a, b] });
    expect(result.pdf.name).toBe("merged.pdf");
    expect(await pageCount(result.pdf)).toBe(3);
  });

  it("rejects when nothing is connected", async () => {
    await expect(run(pdf.merge, { pdfs: [] })).rejects.toThrow();
  });
});

describe("tools/pdf · split", () => {
  it("splits every page by default", async () => {
    const doc = await makePdf(3, "doc");
    const result = await run(pdf.split, { pdf: doc });
    expect(result.pdfs).toHaveLength(3);
    for (const [index, file] of result.pdfs.entries()) {
      expect(file.name).toBe(`doc-part${String(index + 1).padStart(2, "0")}.pdf`);
      expect(await pageCount(file)).toBe(1);
    }
  });

  it("splits into chunks of N pages", async () => {
    const doc = await makePdf(5, "doc");
    const result = await run(pdf.split, { pdf: doc }, { mode: "Every N pages", n: 2 });
    expect(result.pdfs).toHaveLength(3);
    expect(await pageCount(result.pdfs[0])).toBe(2);
    expect(await pageCount(result.pdfs[1])).toBe(2);
    expect(await pageCount(result.pdfs[2])).toBe(1);
  });

  it("creates one file per range", async () => {
    const doc = await makePdf(4, "doc");
    const result = await run(pdf.split, { pdf: doc }, { mode: "Custom ranges", ranges: "1-2; 4" });
    expect(result.pdfs).toHaveLength(2);
    expect(await pageCount(result.pdfs[0])).toBe(2);
    expect(await pageCount(result.pdfs[1])).toBe(1);
    expect(await pageOrder(result.pdfs[1])).toEqual([4]);
  });
});

describe("tools/pdf · extract / remove", () => {
  it("extracts the selected pages in order", async () => {
    const doc = await makePdf(4, "doc");
    const result = await run(pdf.extract, { pdf: doc }, { pages: "3, 1" });
    expect(await pageCount(result.pdf)).toBe(2);
    expect(await pageOrder(result.pdf)).toEqual([3, 1]);
  });

  it("throws when no pages are selected for extract", async () => {
    const doc = await makePdf(2, "doc");
    await expect(run(pdf.extract, { pdf: doc }, { pages: "" })).rejects.toThrow(
      /no pages selected/i
    );
  });

  it("removes the selected pages and keeps the rest", async () => {
    const doc = await makePdf(4, "doc");
    const result = await run(pdf.remove, { pdf: doc }, { pages: "2" });
    expect(await pageCount(result.pdf)).toBe(3);
    expect(await pageOrder(result.pdf)).toEqual([1, 3, 4]);
  });

  it("refuses to remove every page", async () => {
    const doc = await makePdf(2, "doc");
    await expect(run(pdf.remove, { pdf: doc }, { pages: "1-2" })).rejects.toThrow(
      /cannot remove every page/i
    );
  });

  it("removes nothing when no pages are picked (blank)", async () => {
    const doc = await makePdf(2, "doc");
    const result = await run(pdf.remove, { pdf: doc }, { pages: "" });
    expect(await pageCount(result.pdf)).toBe(2);
  });
});

describe("tools/pdf · rotate / reorder / insertBlank", () => {
  it("rotates the selected pages", async () => {
    const doc = await makePdf(2, "doc");
    const result = await run(pdf.rotate, { pdf: doc }, { angle: 90, pages: "1" });
    const rotated = await PDFDocument.load(result.pdf.bytes);
    expect(rotated.getPage(0).getRotation().angle).toBe(90);
    expect(rotated.getPage(1).getRotation().angle).toBe(0);
  });

  it("reorders pages by a custom order", async () => {
    const doc = await makePdf(3, "doc");
    const result = await run(pdf.reorder, { pdf: doc }, { order: "3, 1, 2" });
    expect(await pageOrder(result.pdf)).toEqual([3, 1, 2]);
  });

  it("inserts blank pages after the last page by default", async () => {
    const doc = await makePdf(2, "doc");
    const result = await run(pdf.insertBlank, { pdf: doc }, { count: 2 });
    expect(await pageCount(result.pdf)).toBe(4);
    // The original pages keep their order; blanks match the last page size.
    const order = await pageOrder(result.pdf);
    expect(order.slice(0, 2)).toEqual([1, 2]);
    expect(order).toHaveLength(4);
  });
});

describe("tools/pdf · metadata / info / fromText", () => {
  it("writes metadata fields", async () => {
    const doc = await makePdf(1, "doc");
    const result = await run(
      pdf.metadata,
      { pdf: doc },
      { title: "Invoice", author: "Pipr", keywords: "pdf, test" }
    );
    const loaded = await PDFDocument.load(result.pdf.bytes);
    expect(loaded.getTitle()).toBe("Invoice");
    expect(loaded.getAuthor()).toBe("Pipr");
    // pdf-lib normalizes the keyword list into a space-joined string.
    expect(loaded.getKeywords()).toBe("pdf test");
  });

  it("reports page count in info", async () => {
    const doc = await makePdf(3, "doc");
    const result = await run(pdf.info, { pdf: doc });
    expect(result.pages).toBe(3);
  });

  it("creates a fresh PDF from text", async () => {
    const result = await run(
      pdf.fromText,
      {},
      { title: "Notes", text: "Hello Pipr", filename: "notes.pdf" }
    );
    expect(result.pdf.name).toBe("notes.pdf");
    expect(await pageCount(result.pdf)).toBeGreaterThan(0);
  });

  it("rejects empty text with a clear error", async () => {
    await expect(
      run(pdf.fromText, {}, { title: "Notes", text: "   ", filename: "notes.pdf" })
    ).rejects.toThrow(/Text input is empty/);
  });
});

describe("tools/pdf · lock / unlock", () => {
  it("locks with a user password and unlocks with it", async () => {
    const doc = await makePdf(2, "doc");
    const locked = await run(
      pdf.lock,
      { pdf: doc },
      { userPassword: "secret", print: true }
    );
    expect(locked.pdf.name).toBe("doc-locked.pdf");

    const unlocked = await run(
      pdf.unlock,
      { pdf: locked.pdf },
      { password: "secret" }
    );
    expect(unlocked.pdf.name).toBe("doc-unlocked.pdf");
    expect(await pageCount(unlocked.pdf)).toBe(2);
  });

  it("requires an open password to lock", async () => {
    const doc = await makePdf(1, "doc");
    await expect(run(pdf.lock, { pdf: doc }, {})).rejects.toThrow(
      /open password is required/i
    );
  });

  it("fails to unlock with the wrong password", async () => {
    const doc = await makePdf(1, "doc");
    const locked = await run(pdf.lock, { pdf: doc }, { userPassword: "right" });
    await expect(
      run(pdf.unlock, { pdf: locked.pdf }, { password: "wrong" })
    ).rejects.toThrow();
  });
});

describe("tools/pdf · overlayText / flatten / optimize / preview", () => {
  it("overlays text without changing page count", async () => {
    const doc = await makePdf(2, "doc");
    const result = await run(
      pdf.overlayText,
      { pdf: doc },
      { text: "CONFIDENTIAL", position: "diagonal-center", opacity: 0.5 }
    );
    expect(await pageCount(result.pdf)).toBe(2);
  });

  it("flattens and keeps pages", async () => {
    const doc = await makePdf(1, "doc");
    const result = await run(pdf.flatten, { pdf: doc });
    expect(await pageCount(result.pdf)).toBe(1);
    expect(result.pdf.name).toBe("doc-flat.pdf");
  });

  it("reports the optimization result", async () => {
    const doc = await makePdf(2, "doc");
    const result = await run(pdf.optimize, { pdf: doc });
    expect(result.pdf).toBeDefined();
    expect(typeof result.saved).toBe("string");
    expect(result.saved).toMatch(/KB/);
  });

  it("preview passes the PDF through", async () => {
    const doc = await makePdf(1, "doc");
    const result = await run(pdf.pdfPreview, { pdf: doc });
    expect(result.pdf).toBe(doc);
  });
});
