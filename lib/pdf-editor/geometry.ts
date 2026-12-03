import type { EditorPage } from "./types";

/**
 * All annotation math happens in the page's *unrotated* space, normalized to
 * 0..1 (x by page width, y by page height, top-left origin). The displayed
 * view applies the page's rotation (0 | 90 | 180 | 270, clockwise). These
 * helpers convert between the two so drawing stays WYSIWYG while export stays
 * simple: pdf-lib draws in unrotated space and the /Rotate entry rotates the
 * whole page (content + annotations) uniformly.
 */

export type Rotation = 0 | 90 | 180 | 270;

export function normalizeRotation(angle: number): Rotation {
  return ((((angle % 360) + 360) % 360) / 90) * 90 as Rotation;
}

/** Effective rotation of a page in the editor view. */
export function pageRotation(page: Pick<EditorPage, "baseRotation" | "rotation">): Rotation {
  return normalizeRotation(page.baseRotation + page.rotation);
}

/** Displayed size in points after rotation (90/270 swap width and height). */
export function displaySize(page: Pick<EditorPage, "widthPt" | "heightPt">, rotation: Rotation): {
  width: number;
  height: number;
} {
  return rotation % 180 === 0
    ? { width: page.widthPt, height: page.heightPt }
    : { width: page.heightPt, height: page.widthPt };
}

interface Point {
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Normalized display coords → normalized unrotated coords. */
export function displayToPage(rotation: Rotation, dx: number, dy: number): Point {
  switch (rotation) {
    case 90:
      return { x: dy, y: 1 - dx };
    case 180:
      return { x: 1 - dx, y: 1 - dy };
    case 270:
      return { x: 1 - dy, y: dx };
    default:
      return { x: dx, y: dy };
  }
}

/** Normalized unrotated coords → normalized display coords. */
export function pageToDisplay(rotation: Rotation, u: number, v: number): Point {
  switch (rotation) {
    case 90:
      return { x: 1 - v, y: u };
    case 180:
      return { x: 1 - u, y: 1 - v };
    case 270:
      return { x: v, y: 1 - u };
    default:
      return { x: u, y: v };
  }
}

function mapBox(
  transform: (x: number, y: number) => Point,
  corners: Array<[number, number]>
): Box {
  const mapped = corners.map(([x, y]) => transform(x, y));
  const xs = mapped.map((p) => p.x);
  const ys = mapped.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Normalized unrotated box → normalized display box. */
export function boxToDisplay(
  rotation: Rotation,
  box: Box
): Box {
  return mapBox(
    (x, y) => pageToDisplay(rotation, x, y),
    [
      [box.x, box.y],
      [box.x + box.w, box.y + box.h],
    ]
  );
}

/** Normalized display box → normalized unrotated box. */
export function boxToPage(rotation: Rotation, box: Box): Box {
  return mapBox(
    (x, y) => displayToPage(rotation, x, y),
    [
      [box.x, box.y],
      [box.x + box.w, box.y + box.h],
    ]
  );
}

/**
 * Rotation (degrees, pdf-lib style counter-clockwise) to draw text or images
 * captured while the view was rotated `capturedRotation`, so they appear
 * upright in that view. The viewer later applies the page rotation on top.
 */
export function captureRotationDegrees(capturedRotation: Rotation): number {
  return -capturedRotation;
}

/** Normalized unrotated point → absolute PDF point (bottom-left origin). */
export function toPdfPoint(
  page: Pick<EditorPage, "widthPt" | "heightPt">,
  u: number,
  v: number
): Point {
  return { x: u * page.widthPt, y: page.heightPt - v * page.heightPt };
}

/** Absolute PDF point → normalized unrotated point. */
export function fromPdfPoint(
  page: Pick<EditorPage, "widthPt" | "heightPt">,
  x: number,
  y: number
): Point {
  return { x: x / page.widthPt, y: 1 - y / page.heightPt };
}

/** Min/max box from two arbitrary corners. */
export function normalizeBox(x1: number, y1: number, x2: number, y2: number): Box {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}

/** Distance from a point to a segment, in the same units as the inputs. */
export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  let t = ((px - x1) * dx + (py - y1) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
