import { describe, expect, it } from "vitest";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { makePdf, pageCount, pageOrder } from "../helpers/pdf";
import { buildEditorPdf, imageAnchor, loadEditorResult } from "@/lib/pdf-editor/export";
import type { AnnotationMap, EditorPage, WatermarkOptions } from "@/lib/pdf-editor/types";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function makePage(id: string, docId: string | null, index: number, rotation = 0): EditorPage {
  return {
    id,
    docId,
    index,
    widthPt: 600,
    heightPt: 800,
    baseRotation: 0,
    rotation,
  };
}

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

const watermark: WatermarkOptions = {
  text: "CONFIDENTIAL",
  size: 48,
  color: "#888888",
  opacity: 0.4,
  angle: 45,
  position: "diagonal-center",
  margin: 28,
  skipFirst: false,
};

describe("pdf-editor/export", () => {
  it("exports pages in the edited order with applied rotation", async () => {
    const doc = await makePdf(3, "doc");
    const pages = [
      makePage("p3", doc.name, 2),
      makePage("p1", doc.name, 0, 90),
      makePage("p2", doc.name, 1),
    ];
    const result = await buildEditorPdf({
      pages,
      annotations: {},
      docs: { [doc.name]: doc },
      options: { filename: "out.pdf", watermark: null },
    });

    expect(await pageCount(result)).toBe(3);
    expect(await pageOrder(result)).toEqual([3, 1, 2]);
    const reloaded = await loadEditorResult(result);
    expect(reloaded.getPage(1).getRotation().angle).toBe(90);
    expect(reloaded.getPage(0).getRotation().angle).toBe(0);
  });

  it("adds blank pages at the requested size", async () => {
    const doc = await makePdf(1, "doc");
    const pages = [
      makePage("p1", doc.name, 0),
      { ...makePage("b1", null, 0), widthPt: 595, heightPt: 842 },
    ];
    const result = await buildEditorPdf({
      pages,
      annotations: {},
      docs: { [doc.name]: doc },
      options: { filename: "out.pdf", watermark: null },
    });
    expect(await pageCount(result)).toBe(2);
    const reloaded = await loadEditorResult(result);
    expect(reloaded.getPage(1).getSize()).toEqual({ width: 595, height: 842 });
  });

  it("draws a text annotation at the mapped point with capture rotation", async () => {
    const doc = await makePdf(1, "doc");
    const annotations: AnnotationMap = {
      p1: [
        {
          id: "a1",
          pageId: "p1",
          type: "text",
          text: "hello",
          color: "#111111",
          opacity: 1,
          x: 0.5,
          y: 0.25,
          fontSize: 14,
          rot: 90,
        },
      ],
    };
    const result = await buildEditorPdf({
      pages: [makePage("p1", doc.name, 0)],
      annotations,
      docs: { [doc.name]: doc },
      options: { filename: "out.pdf", watermark: null },
    });
    const reloaded = await loadEditorResult(result);
    const text = contentText(reloaded, 0);
    expect(text).toContain("<68656C6C6F> Tj"); // "hello" as a hex string
    // rotate(-90) → matrix [0, -1, 1, 0]; anchor: x = 0.5*600 = 300,
    // baseline = 800 - 0.25*800 - 14*0.75 = 589.5
    expect(text).toMatch(/-?0(\.\d+)? -1 1 -?0(\.\d+)? 300 589\.5 Tm/);
  });

  it("stamps the watermark on every page unless skip-first", async () => {
    const doc = await makePdf(2, "doc");
    const pages = [makePage("p1", doc.name, 0), makePage("p2", doc.name, 1)];
    const withWatermark = await buildEditorPdf({
      pages,
      annotations: {},
      docs: { [doc.name]: doc },
      options: { filename: "out.pdf", watermark: { ...watermark, skipFirst: true } },
    });
    const reloaded = await loadEditorResult(withWatermark);
    expect(contentText(reloaded, 0)).not.toContain("434F4E464944454E5449414C");
    expect(contentText(reloaded, 1)).toContain("434F4E464944454E5449414C");
  });

  it("draws paths, shapes and images without error", async () => {
    const doc = await makePdf(1, "doc");
    const annotations: AnnotationMap = {
      p1: [
        {
          id: "a1",
          pageId: "p1",
          type: "path",
          color: "#FF6B6B",
          opacity: 1,
          width: 3,
          points: [
            [0.1, 0.1],
            [0.5, 0.5],
            [0.9, 0.2],
          ],
        },
        {
          id: "a2",
          pageId: "p1",
          type: "highlight",
          color: "#FFE066",
          opacity: 0.4,
          width: 16,
          points: [[0.1, 0.3]],
        },
        {
          id: "a3",
          pageId: "p1",
          type: "rect",
          color: "#000000",
          opacity: 1,
          x: 0.2,
          y: 0.2,
          w: 0.4,
          h: 0.3,
          width: 2,
          fill: true,
        },
        {
          id: "a4",
          pageId: "p1",
          type: "ellipse",
          color: "#0000FF",
          opacity: 1,
          x: 0.3,
          y: 0.5,
          w: 0.2,
          h: 0.2,
          width: 2,
          fill: false,
        },
        {
          id: "a5",
          pageId: "p1",
          type: "line",
          color: "#000000",
          opacity: 1,
          x1: 0.1,
          y1: 0.9,
          x2: 0.9,
          y2: 0.8,
          width: 2,
        },
        {
          id: "a6",
          pageId: "p1",
          type: "arrow",
          color: "#000000",
          opacity: 1,
          x1: 0.1,
          y1: 0.4,
          x2: 0.6,
          y2: 0.4,
          width: 2,
        },
        {
          id: "a7",
          pageId: "p1",
          type: "image",
          color: "#000000",
          opacity: 1,
          x: 0.6,
          y: 0.6,
          w: 0.2,
          h: 0.2,
          dataUrl: TINY_PNG,
          rot: 90,
        },
      ],
    };
    const result = await buildEditorPdf({
      pages: [makePage("p1", doc.name, 0)],
      annotations,
      docs: { [doc.name]: doc },
      options: { filename: "out.pdf", watermark: null },
    });
    expect(await pageCount(result)).toBe(1);
    const reloaded = await loadEditorResult(result);
    const text = contentText(reloaded, 0);
    expect(text).toContain("300 400 l"); // pen path segment
    expect(text).toMatch(/\/Image-\d+ Do/); // image xobject drawn
  });

  it("rejects empty exports and missing sources", async () => {
    await expect(
      buildEditorPdf({
        pages: [],
        annotations: {},
        docs: {},
        options: { filename: "x.pdf", watermark: null },
      })
    ).rejects.toThrow(/Nothing to export/);

    const doc = await makePdf(1, "doc");
    await expect(
      buildEditorPdf({
        pages: [makePage("p1", "missing", 0)],
        annotations: {},
        docs: { [doc.name]: doc },
        options: { filename: "x.pdf", watermark: null },
      })
    ).rejects.toThrow(/Source document is missing/);
  });

  it("picks the right image anchor per capture rotation", () => {
    const source = { widthPt: 600, heightPt: 800 };
    const base = {
      id: "a",
      pageId: "p1",
      color: "#000",
      opacity: 1,
      type: "image" as const,
      dataUrl: TINY_PNG,
    };
    const box = { x: 0.5, y: 0.5, w: 0.2, h: 0.25 };
    // bottom = 800 - (0.5+0.25)*800 = 200; top = 800 - 0.5*800 = 400
    expect(imageAnchor({ ...base, ...box, rot: 0 }, source)).toEqual({ x: 300, y: 200 });
    expect(imageAnchor({ ...base, ...box, rot: 90 }, source)).toEqual({ x: 300, y: 400 });
    expect(imageAnchor({ ...base, ...box, rot: 180 }, source)).toEqual({ x: 420, y: 400 });
    expect(imageAnchor({ ...base, ...box, rot: 270 }, source)).toEqual({ x: 420, y: 200 });
  });
});
