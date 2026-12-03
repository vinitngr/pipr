import { z } from "zod";

const paramValue = z.union([z.string(), z.number(), z.boolean()]);

export const workflowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  x: z.number(),
  y: z.number(),
  params: z.record(z.string(), paramValue).default({}),
});

export const workflowEdgeSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  fromPort: z.string().min(1),
  to: z.string().min(1),
  toPort: z.string().min(1),
});

export const workflowGraphSchema = z.object({
  nodes: z.array(workflowNodeSchema),
  edges: z.array(workflowEdgeSchema),
});

export const workflowVersionSchema = z.object({
  version: z.number(),
  createdAt: z.number(),
  name: z.string(),
  graph: workflowGraphSchema,
});

export const storedWorkflowSchema = workflowGraphSchema.extend({
  id: z.string().min(1),
  name: z.string().min(1),
  desc: z.string().default(""),
  icon: z.string().default("workflow"),
  builtin: z.boolean().default(false),
  version: z.number().default(1),
  createdAt: z.number().default(0),
  updatedAt: z.number().default(0),
  publishedAt: z.number().optional(),
  visibility: z.enum(["private", "public"]).optional(),
  history: z.array(workflowVersionSchema).default([]),
});

export const storedFileMetaSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["pdf", "image", "file"]),
  name: z.string().min(1),
  mime: z.string(),
  size: z.number().nonnegative(),
  createdAt: z.number(),
  source: z.string().default("upload"),
  starred: z.boolean().optional(),
});

export const runNodeStatSchema = z.object({
  nodeId: z.string(),
  state: z.enum(["pending", "running", "done", "error"]),
  ms: z.number().optional(),
  error: z.string().optional(),
  output: z.string().optional(),
});

export const runRecordSchema = z.object({
  id: z.string().min(1),
  at: z.number(),
  title: z.string(),
  toolId: z.string().optional(),
  workflowId: z.string().optional(),
  ok: z.boolean(),
  ms: z.number(),
  outputs: z.array(z.string()),
  error: z.string().optional(),
  nodeStats: z.array(runNodeStatSchema).optional(),
});

export const savedItemSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["tool", "workflow"]),
  refId: z.string().min(1),
  createdAt: z.number(),
});

export const workflowBundleSchema = z.object({
  format: z.literal("pipr.workflow"),
  formatVersion: z.literal(1),
  exportedAt: z.number(),
  workflow: storedWorkflowSchema,
  dependencies: z.array(storedWorkflowSchema).default([]),
});

export const preferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("system"),
  accent: z
    .enum(["neutral", "blue", "indigo", "emerald", "violet", "rose", "amber"])
    .default("neutral"),
  locale: z.enum(["en", "hi"]).default("en"),
  autosaveOutputs: z.boolean().default(true),
  autoSaveDrafts: z.boolean().default(true),
  compactCards: z.boolean().default(false),
  keepHistory: z.boolean().default(true),
});
