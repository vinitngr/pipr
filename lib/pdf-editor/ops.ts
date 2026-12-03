import { uid } from "@/lib/utils/id";
import type { Annotation, AnnotationMap, EditorPage, EditorSnapshot } from "./types";

/** Rotate the given pages by ±90°. */
export function rotatePages(
  pages: EditorPage[],
  ids: ReadonlySet<string>,
  direction: -1 | 1
): EditorPage[] {
  return pages.map((page) =>
    ids.has(page.id)
      ? { ...page, rotation: (((page.rotation + direction * 90) % 360) + 360) % 360 }
      : page
  );
}

export interface PageMutation {
  pages: EditorPage[];
  annotations: AnnotationMap;
}

function cloneAnnotation(annotation: Annotation, newPageId: string): Annotation {
  return { ...annotation, id: uid(), pageId: newPageId };
}

export interface DuplicateResult extends PageMutation {
  /** Ids of the freshly inserted copies, in page order. */
  addedIds: string[];
}

/**
 * Duplicate the selected pages in place (each copy directly after its
 * original). Annotations are cloned onto the copies.
 */
export function duplicatePages(
  pages: EditorPage[],
  ids: ReadonlySet<string>,
  annotations: AnnotationMap
): DuplicateResult {
  const nextPages: EditorPage[] = [];
  const nextAnnotations: AnnotationMap = {};
  const addedIds: string[] = [];
  for (const page of pages) {
    nextPages.push(page);
    if (ids.has(page.id)) {
      const copy: EditorPage = {
        ...page,
        id: uid(),
        docId: page.docId,
      };
      addedIds.push(copy.id);
      nextPages.push(copy);
      const source = annotations[page.id];
      nextAnnotations[page.id] = source ? source.slice() : [];
      nextAnnotations[copy.id] = source
        ? source.map((annotation) => cloneAnnotation(annotation, copy.id))
        : [];
    } else if (annotations[page.id]) {
      nextAnnotations[page.id] = annotations[page.id].slice();
    }
  }
  return { pages: nextPages, annotations: nextAnnotations, addedIds };
}

/** Remove pages (and their annotations) from the working set. */
export function deletePages(
  pages: EditorPage[],
  ids: ReadonlySet<string>,
  annotations: AnnotationMap
): PageMutation {
  const nextAnnotations: AnnotationMap = {};
  for (const [pageId, list] of Object.entries(annotations)) {
    if (!ids.has(pageId)) nextAnnotations[pageId] = list.slice();
  }
  return {
    pages: pages.filter((page) => !ids.has(page.id)),
    annotations: nextAnnotations,
  };
}

/**
 * Move the given pages so the block lands at `targetIndex` (insert position in
 * the array *without* the moving pages). `place` shifts the insertion point by
 * one when dropping after an item.
 */
export function movePages(
  pages: EditorPage[],
  ids: ReadonlySet<string>,
  targetIndex: number,
  place: "before" | "after"
): EditorPage[] {
  const moving = pages.filter((page) => ids.has(page.id));
  if (!moving.length) return pages;
  const movingIds = new Set(moving.map((page) => page.id));
  const rest = pages.filter((page) => !movingIds.has(page.id));
  let insertAt = Math.max(0, Math.min(rest.length, targetIndex));
  if (place === "after") insertAt += 1;
  const head = rest.slice(0, insertAt);
  const tail = rest.slice(insertAt);
  return [...head, ...moving, ...tail];
}

/** Reverse the full page order. */
export function reversePages(pages: EditorPage[]): EditorPage[] {
  return pages.slice().reverse();
}

/** Insert a blank page after `afterId` (or at the end when null). */
export function insertBlankPage(
  pages: EditorPage[],
  afterId: string | null,
  size: { widthPt: number; heightPt: number }
): { pages: EditorPage[]; page: EditorPage } {
  const page: EditorPage = {
    id: uid(),
    docId: null,
    index: 0,
    widthPt: size.widthPt,
    heightPt: size.heightPt,
    baseRotation: 0,
    rotation: 0,
  };
  if (!afterId) return { pages: [...pages, page], page };
  const index = pages.findIndex((entry) => entry.id === afterId);
  if (index === -1) return { pages: [...pages, page], page };
  const next = pages.slice();
  next.splice(index + 1, 0, page);
  return { pages: next, page };
}

/**
 * Indexes (in the current order) of the source pages behind the given page
 * ids — used for "extract selection to a new PDF".
 */
export function extractionPlan(
  pages: EditorPage[],
  ids: ReadonlySet<string>
): Array<{ docId: string | null; index: number }> {
  return pages
    .filter((page) => ids.has(page.id) && page.docId !== null)
    .map((page) => ({ docId: page.docId, index: page.index }));
}

/** Annotations for one page (never null in state; empty list is canonical). */
export function annotationsForPage(
  annotations: AnnotationMap,
  pageId: string
): Annotation[] {
  return annotations[pageId] ?? [];
}

/** Move an annotation to the end of its page's list (drawn last, on top). */
export function bringAnnotationToFront(
  annotations: AnnotationMap,
  annotation: Annotation
): AnnotationMap {
  const list = annotations[annotation.pageId] ?? [];
  return {
    ...annotations,
    [annotation.pageId]: [...list.filter((item) => item.id !== annotation.id), annotation],
  };
}

export interface HistoryState {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
}

export const HISTORY_LIMIT = 60;

function cloneSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return {
    pages: snapshot.pages.map((page) => ({ ...page })),
    annotations: Object.fromEntries(
      Object.entries(snapshot.annotations).map(([key, list]) => [key, list.slice()])
    ),
  };
}

/** Commit a new present state, clearing the redo stack. */
export function pushHistory(
  state: HistoryState,
  next: EditorSnapshot
): HistoryState {
  const past = [...state.past, cloneSnapshot(state.present)];
  return {
    past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
    present: cloneSnapshot(next),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (!state.past.length) return state;
  const past = state.past.slice();
  const present = past.pop()!;
  return {
    past,
    present,
    future: [cloneSnapshot(state.present), ...state.future].slice(0, HISTORY_LIMIT),
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (!state.future.length) return state;
  const [present, ...future] = state.future;
  return {
    past: [...state.past, cloneSnapshot(state.present)].slice(-HISTORY_LIMIT),
    present,
    future,
  };
}
