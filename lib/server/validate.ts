/**
 * Pure validation for the community publish API. No Node APIs — safe to
 * import from client code and unit tests.
 */
import { COMMUNITY_CATEGORIES, MAX_DOCS_LENGTH, MAX_TAGS, TAG_LENGTH } from "./limits";

export interface PublishMeta {
  title: string;
  description: string;
  docs: string;
  category: string;
  tags: string[];
  coverUrl: string | null;
  visibility: "public" | "private";
}

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Validate + sanitize the metadata part of a publish payload. */
export function parsePublishMeta(body: unknown): Validated<PublishMeta> {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Expected an object body" };
  }
  const raw = body as Record<string, unknown>;

  const title = (asString(raw.title) ?? "").trim();
  if (title.length < 3 || title.length > 80) {
    return { ok: false, error: "Title must be 3–80 characters" };
  }

  const description = (asString(raw.description) ?? "").trim().slice(0, 600);

  // Markdown docs — rendered on the detail page, hard-capped.
  const docs = (asString(raw.docs) ?? "").trim().slice(0, MAX_DOCS_LENGTH);

  const rawCategory = (asString(raw.category) ?? "").trim().toLowerCase();
  const category = (COMMUNITY_CATEGORIES as readonly string[]).includes(rawCategory)
    ? rawCategory
    : "other";

  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];
  const tags: string[] = [];
  for (const item of rawTags) {
    const tag = (asString(item) ?? "").trim();
    if (tag.length < 2 || tag.length > TAG_LENGTH) continue;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) continue;
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }

  const coverUrl = (asString(raw.coverUrl) ?? "").trim();
  if (coverUrl && !/^https?:\/\/\S+$/i.test(coverUrl)) {
    return { ok: false, error: "Cover image URL must start with http:// or https://" };
  }
  if (coverUrl.length > 500) {
    return { ok: false, error: "Cover image URL is too long" };
  }

  const visibility = raw.visibility === "private" ? "private" : "public";

  return {
    ok: true,
    value: { title, description, docs, category, tags, coverUrl: coverUrl || null, visibility },
  };
}

/** Minimal shape the community stores — only the runnable graph. */
export interface CommunityGraph {
  nodes: Array<{
    id: string;
    type: string;
    x: number;
    y: number;
    params: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    from: string;
    fromPort: string;
    to: string;
    toPort: string;
  }>;
}

const MAX_NODES = 200;
const MAX_EDGES = 400;

/** Validate the graph part of a publish payload. */
export function parseGraph(data: unknown): Validated<CommunityGraph> {
  if (!data || typeof data !== "object") {
    return { ok: false, error: "Workflow data is missing" };
  }
  const raw = data as Record<string, unknown>;
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : null;
  const rawEdges = Array.isArray(raw.edges) ? raw.edges : null;
  if (!rawNodes || !rawEdges) {
    return { ok: false, error: "Workflow data must contain nodes and edges" };
  }
  if (rawNodes.length === 0) {
    return { ok: false, error: "Workflow has no nodes" };
  }
  if (rawNodes.length > MAX_NODES) {
    return { ok: false, error: `Workflow has too many nodes (max ${MAX_NODES})` };
  }
  if (rawEdges.length > MAX_EDGES) {
    return { ok: false, error: `Workflow has too many connections (max ${MAX_EDGES})` };
  }

  const nodes: CommunityGraph["nodes"] = [];
  for (const node of rawNodes) {
    if (!node || typeof node !== "object") {
      return { ok: false, error: "Workflow has an invalid node" };
    }
    const n = node as Record<string, unknown>;
    const id = asString(n.id);
    const type = asString(n.type);
    if (!id || !type) {
      return { ok: false, error: "Workflow has an invalid node" };
    }
    nodes.push({
      id,
      type,
      x: typeof n.x === "number" ? n.x : 0,
      y: typeof n.y === "number" ? n.y : 0,
      params:
        n.params && typeof n.params === "object" && !Array.isArray(n.params)
          ? (n.params as Record<string, unknown>)
          : {},
    });
  }

  const edges: CommunityGraph["edges"] = [];
  for (const edge of rawEdges) {
    if (!edge || typeof edge !== "object") continue;
    const e = edge as Record<string, unknown>;
    const id = asString(e.id);
    const from = asString(e.from);
    const to = asString(e.to);
    if (!id || !from || !to) continue;
    edges.push({
      id,
      from,
      fromPort: asString(e.fromPort) ?? "",
      to,
      toPort: asString(e.toPort) ?? "",
    });
  }

  return { ok: true, value: { nodes, edges } };
}
