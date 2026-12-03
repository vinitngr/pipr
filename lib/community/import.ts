"use client";

import type { StoredWorkflow } from "@/lib/types";
import { slugify } from "@/lib/utils/text";
import { uid } from "@/lib/utils/id";
import { parseGraph } from "@/lib/server/validate";

export interface CommunityWorkflow {
  id: string;
  title: string;
  description: string;
  docs?: string;
  category: string;
  tags: string[];
  coverUrl: string | null;
  likes: number;
  likedByMe: boolean;
  nodeCount: number;
  sizeBytes: number;
  forkedFromId: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  author: { login: string; name: string; avatar: string } | null;
  data?: unknown;
}

/**
 * Turn a community snapshot into a local StoredWorkflow (a "fork" — a full
 * copy on this device, tagged with where it came from).
 */
export function importCommunityWorkflow(
  item: CommunityWorkflow,
  opts?: { asOwner?: boolean }
): { ok: true; workflow: StoredWorkflow } | { ok: false; error: string } {
  const graph = parseGraph(item.data);
  if (!graph.ok) return { ok: false, error: graph.error };
  const now = Date.now();
  return {
    ok: true,
    workflow: {
      id: `wf-${slugify(item.title) || uid(6)}`,
      name: item.title,
      desc: item.description,
      icon: "workflow",
      builtin: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
      history: [],
      nodes: graph.value.nodes as StoredWorkflow["nodes"],
      edges: graph.value.edges as StoredWorkflow["edges"],
      forkedFrom: {
        id: item.id,
        title: item.title,
        author: item.author?.login,
      },
      // Your own snapshot: future publishes update this server row.
      publishedId: opts?.asOwner ? item.id : undefined,
      docs: item.docs || undefined,
    },
  };
}
