import type { BinaryValue } from "@/lib/types";

/** A source document loaded into the editor (kept in memory only). */
export interface EditorDoc {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/** One page in the working set, in the page's unrotated coordinate space. */
export interface EditorPage {
  id: string;
  /** Source document id, or null for inserted blank pages. */
  docId: string | null;
  /** Page index inside the source document. */
  index: number;
  /** Unrotated page size in points. */
  widthPt: number;
  heightPt: number;
  /** Rotation already stored in the source PDF (/Rotate). */
  baseRotation: number;
  /** Extra rotation applied in the editor (0 | 90 | 180 | 270). */
  rotation: number;
}

export type AnnotationType =
  | "path"
  | "highlight"
  | "rect"
  | "ellipse"
  | "line"
  | "arrow"
  | "text"
  | "image";

interface AnnotationBase {
  id: string;
  /** Id of the page this annotation belongs to. */
  pageId: string;
  color: string;
  /** 0..1 */
  opacity: number;
}

/** Freehand stroke. Points are normalized to the page's unrotated size. */
export interface PathAnnotation extends AnnotationBase {
  type: "path" | "highlight";
  /** Stroke width in points (absolute, not normalized). */
  width: number;
  points: Array<[number, number]>;
}

export interface ShapeAnnotation extends AnnotationBase {
  type: "rect" | "ellipse";
  /** Normalized box in unrotated space (x/y = top-left corner). */
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  fill: boolean;
}

export interface LineAnnotation extends AnnotationBase {
  type: "line" | "arrow";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface TextAnnotation extends AnnotationBase {
  type: "text";
  /** Top-left of the first line, normalized in unrotated space. */
  x: number;
  y: number;
  text: string;
  /** Font size in points. */
  fontSize: number;
  /** Page rotation at capture time — keeps text horizontal when exported. */
  rot: number;
}

export interface ImageAnnotation extends AnnotationBase {
  type: "image";
  x: number;
  y: number;
  w: number;
  h: number;
  /** PNG data URL of the (unrotated-space) image. */
  dataUrl: string;
  /** Page rotation at capture time. */
  rot: number;
}

export type Annotation =
  | PathAnnotation
  | ShapeAnnotation
  | LineAnnotation
  | TextAnnotation
  | ImageAnnotation;

export type AnnotationMap = Record<string, Annotation[]>;

export interface WatermarkOptions {
  text: string;
  size: number;
  color: string;
  opacity: number;
  angle: number;
  position:
    | "diagonal-center"
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";
  margin: number;
  skipFirst: boolean;
}

export interface ExportOptions {
  filename: string;
  watermark: WatermarkOptions | null;
}

/** Full editor state — the unit that undo/redo snapshots. */
export interface EditorSnapshot {
  pages: EditorPage[];
  annotations: AnnotationMap;
}

export type EditorMode = "organize" | "annotate";

/** Output of building the final PDF — reuses the BinaryValue pipeline. */
export type EditorExport = BinaryValue;

/** Annotation pen styles for the editor's style panel. */
export interface EditorStyle {
  color: string;
  /** Stroke width in points. */
  strokeWidth: number;
  /** 0..1 */
  opacity: number;
  /** Font size in points for text annotations. */
  fontSize: number;
}

export const DEFAULT_WATERMARK: WatermarkOptions = {
  text: "CONFIDENTIAL",
  size: 72,
  color: "#8A8A8A",
  opacity: 0.35,
  angle: 45,
  position: "diagonal-center",
  margin: 28,
  skipFirst: false,
};

export const DEFAULT_STYLE: EditorStyle = {
  color: "#FF6B6B",
  strokeWidth: 2,
  opacity: 1,
  fontSize: 16,
};
