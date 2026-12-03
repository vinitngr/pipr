import { describe, expect, it } from "vitest";
import {
  bringAnnotationToFront,
  deletePages,
  duplicatePages,
  extractionPlan,
  insertBlankPage,
  movePages,
  pushHistory,
  redoHistory,
  reversePages,
  rotatePages,
  undoHistory,
} from "@/lib/pdf-editor/ops";
import type { Annotation, EditorPage, EditorSnapshot } from "@/lib/pdf-editor/types";

function makePages(count: number): EditorPage[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    docId: "d1",
    index,
    widthPt: 600,
    heightPt: 800,
    baseRotation: 0,
    rotation: 0,
  }));
}

function textAnnotation(pageId: string, text = "hello", suffix = pageId): Annotation {
  return {
    id: `a-${suffix}`,
    pageId,
    type: "text",
    text,
    color: "#000000",
    opacity: 1,
    x: 0.1,
    y: 0.1,
    fontSize: 14,
    rot: 0,
  };
}

describe("pdf-editor/ops", () => {
  it("rotates only the selected pages", () => {
    const pages = rotatePages(makePages(3), new Set(["p2"]), 1);
    expect(pages.map((page) => page.rotation)).toEqual([0, 90, 0]);
    expect(rotatePages(makePages(1), new Set(["p1"]), -1)[0].rotation).toBe(270);
  });

  it("duplicates selected pages with cloned annotations", () => {
    const pages = makePages(2);
    const annotations = { p1: [textAnnotation("p1")] };
    const result = duplicatePages(pages, new Set(["p1"]), annotations);
    expect(result.pages).toHaveLength(3);
    expect(result.pages[1].docId).toBe("d1");
    expect(result.pages[1].index).toBe(0);
    expect(result.pages[1].id).not.toBe("p1");
    expect(result.annotations[result.pages[1].id]).toHaveLength(1);
    expect(result.annotations[result.pages[1].id]![0].id).not.toBe("a-p1");
    expect(result.annotations.p1).toHaveLength(1);
  });

  it("deletes pages and drops their annotations", () => {
    const pages = makePages(3);
    const annotations = {
      p1: [textAnnotation("p1")],
      p2: [textAnnotation("p2")],
    };
    const result = deletePages(pages, new Set(["p2"]), annotations);
    expect(result.pages.map((page) => page.id)).toEqual(["p1", "p3"]);
    expect(Object.keys(result.annotations)).toEqual(["p1"]);
  });

  it("moves a selected block to a target position", () => {
    const pages = makePages(5);
    // Move p2+p3 before p1.
    const moved = movePages(pages, new Set(["p2", "p3"]), 0, "before");
    expect(moved.map((page) => page.id)).toEqual(["p2", "p3", "p1", "p4", "p5"]);
    // Drop after p5.
    const movedEnd = movePages(pages, new Set(["p2"]), 4, "after");
    expect(movedEnd.map((page) => page.id)).toEqual(["p1", "p3", "p4", "p5", "p2"]);
  });

  it("reverses the full order", () => {
    expect(reversePages(makePages(3)).map((page) => page.id)).toEqual(["p3", "p2", "p1"]);
  });

  it("inserts blank pages after a given page or at the end", () => {
    const pages = makePages(2);
    const atEnd = insertBlankPage(pages, null, { widthPt: 595, heightPt: 842 });
    expect(atEnd.pages).toHaveLength(3);
    expect(atEnd.page.docId).toBeNull();
    const afterFirst = insertBlankPage(pages, "p1", { widthPt: 595, heightPt: 842 });
    expect(afterFirst.pages[1].docId).toBeNull();
  });

  it("plans extraction for selected source pages only", () => {
    const pages = makePages(3);
    pages[2].docId = null; // blank page
    expect(extractionPlan(pages, new Set(["p1", "p3", "p2"]))).toEqual([
      { docId: "d1", index: 0 },
      { docId: "d1", index: 1 },
    ]);
  });

  it("brings annotations to the front of their page list", () => {
    const a = textAnnotation("p1", "first", "one");
    const b = textAnnotation("p1", "second", "two");
    const next = bringAnnotationToFront(
      { p1: [a, b] },
      a
    );
    expect(next.p1?.map((item) => item.id)).toEqual([b.id, a.id]);
  });

  it("pushes, undoes and redoes snapshots with a cap", () => {
    const initial: EditorSnapshot = { pages: makePages(1), annotations: {} };
    let history = { past: [] as EditorSnapshot[], present: initial, future: [] as EditorSnapshot[] };
    const second: EditorSnapshot = { pages: makePages(2), annotations: {} };
    history = pushHistory(history, second);
    expect(history.present.pages).toHaveLength(2);
    expect(history.past).toHaveLength(1);

    const undone = undoHistory(history);
    expect(undone.present.pages).toHaveLength(1);
    expect(undone.future).toHaveLength(1);

    const redone = redoHistory(undone);
    expect(redone.present.pages).toHaveLength(2);
    expect(redone.future).toHaveLength(0);
  });

  it("caps history depth and clears the redo stack on commit", () => {
    let history = { past: [] as EditorSnapshot[], present: { pages: makePages(1), annotations: {} }, future: [] as EditorSnapshot[] };
    for (let i = 0; i < 70; i++) {
      history = pushHistory(history, { pages: makePages(i + 2), annotations: {} });
    }
    expect(history.past).toHaveLength(60);
    history = undoHistory(history);
    history = pushHistory(history, { pages: makePages(3), annotations: {} });
    expect(history.future).toHaveLength(0);
  });
});
