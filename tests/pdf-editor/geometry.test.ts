import { describe, expect, it } from "vitest";
import {
  boxToDisplay,
  boxToPage,
  captureRotationDegrees,
  displaySize,
  displayToPage,
  distanceToSegment,
  normalizeBox,
  normalizeRotation,
  pageRotation,
  pageToDisplay,
  toPdfPoint,
} from "@/lib/pdf-editor/geometry";
import type { EditorPage } from "@/lib/pdf-editor/types";

const page: EditorPage = {
  id: "p1",
  docId: "d1",
  index: 0,
  widthPt: 600,
  heightPt: 800,
  baseRotation: 0,
  rotation: 0,
};

describe("pdf-editor/geometry", () => {
  it("normalizes rotations into 0/90/180/270", () => {
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(180)).toBe(180);
  });

  it("combines base and user rotation", () => {
    expect(pageRotation({ baseRotation: 90, rotation: 180 })).toBe(270);
    expect(pageRotation({ baseRotation: 270, rotation: -180 })).toBe(90);
  });

  it("swaps the display size for quarter turns", () => {
    expect(displaySize(page, 0)).toEqual({ width: 600, height: 800 });
    expect(displaySize(page, 90)).toEqual({ width: 800, height: 600 });
  });

  it("round-trips display → page → display for every rotation", () => {
    for (const rotation of [0, 90, 180, 270] as const) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 1],
        [0.25, 0.75],
        [0.9, 0.1],
      ]) {
        const mapped = displayToPage(rotation, dx, dy);
        const back = pageToDisplay(rotation, mapped.x, mapped.y);
        expect(back.x).toBeCloseTo(dx, 10);
        expect(back.y).toBeCloseTo(dy, 10);
      }
    }
  });

  it("maps corners into the rotated display box", () => {
    // A box covering the whole page covers the whole display, whatever the rotation.
    expect(boxToDisplay(90, { x: 0, y: 0, w: 1, h: 1 })).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    // A box at the top-left of an unrotated page lands top-right at 90°.
    const box = boxToDisplay(90, { x: 0, y: 0, w: 0.2, h: 0.5 });
    expect(box.x).toBeCloseTo(0.5);
    expect(box.y).toBeCloseTo(0);
    expect(box.w).toBeCloseTo(0.5);
    expect(box.h).toBeCloseTo(0.2);
  });

  it("round-trips boxes display ↔ page", () => {
    for (const rotation of [0, 90, 180, 270] as const) {
      const source = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 };
      const display = boxToDisplay(rotation, source);
      const back = boxToPage(rotation, display);
      expect(back.x).toBeCloseTo(source.x, 10);
      expect(back.y).toBeCloseTo(source.y, 10);
      expect(back.w).toBeCloseTo(source.w, 10);
      expect(back.h).toBeCloseTo(source.h, 10);
    }
  });

  it("converts normalized page coords to PDF points", () => {
    expect(toPdfPoint(page, 0, 0)).toEqual({ x: 0, y: 800 });
    expect(toPdfPoint(page, 1, 1)).toEqual({ x: 600, y: 0 });
    expect(toPdfPoint(page, 0.5, 0.25)).toEqual({ x: 300, y: 600 });
  });

  it("keeps capture rotation upright in the captured view", () => {
    expect(captureRotationDegrees(0)).toBe(-0);
    expect(captureRotationDegrees(90)).toBe(-90);
    expect(captureRotationDegrees(270)).toBe(-270);
  });

  it("normalizes boxes drawn from any corner", () => {
    const box = normalizeBox(0.8, 0.9, 0.2, 0.3);
    expect(box.x).toBeCloseTo(0.2);
    expect(box.y).toBeCloseTo(0.3);
    expect(box.w).toBeCloseTo(0.6);
    expect(box.h).toBeCloseTo(0.6);
  });

  it("measures segment distance for hit tests", () => {
    expect(distanceToSegment(1, 1, 0, 0, 2, 0)).toBe(1);
    expect(distanceToSegment(5, 0, 0, 0, 2, 0)).toBe(3);
    expect(distanceToSegment(1, 0, 0, 0, 2, 0)).toBe(0);
  });
});
