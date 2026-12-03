import type { ToolCategory } from "./types";

export interface CategoryInfo {
  id: ToolCategory;
  label: string;
  description: string;
  order: number;
  featured?: string[];
  /** Hidden categories are editor-only (I/O and constants). */
  hidden?: boolean;
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: "pdf",
    label: "PDF",
    description: "Merge, split, secure and edit documents.",
    order: 1,
    featured: ["pdf.merge", "pdf.split", "pdf.reorder"],
  },
  {
    id: "generators",
    label: "Generators & HTML",
    description: "Invoices, covers, passwords, IDs and HTML templates.",
    order: 2,
    featured: ["html.toPdf", "html.template", "html.preview"],
  },
  {
    id: "text",
    label: "Text & Data",
    description: "Clean up, shape and hash text and data between nodes.",
    order: 3,
    featured: ["text.contains", "text.case", "text.replace"],
  },
  {
    id: "math",
    label: "Math",
    description: "Calculate expressions between nodes.",
    order: 4,
    featured: ["math.calculate"],
  },
  {
    id: "security",
    label: "Security & Data",
    description: "Keys, encryption, JWT, random data and redaction.",
    order: 5,
    featured: ["sec.keypair", "sec.crypt", "sec.jwt"],
  },
  {
    id: "files",
    label: "Files & Lists",
    description: "Rename, bundle and pick files.",
    order: 6,
    featured: ["file.zip", "file.rename", "list.pick"],
  },
  {
    id: "io",
    label: "Workflow I/O",
    description: "Inputs and outputs that define a workflow.",
    order: 7,
    hidden: true,
  },
  {
    id: "constants",
    label: "Constants",
    description: "Fixed values for the editor.",
    order: 8,
    hidden: true,
  },
  {
    id: "workflow",
    label: "Workflows",
    description: "Composite tools built from other nodes.",
    order: 9,
    featured: ["wf:bw-invoice", "wf:bw-secure", "wf:bw-merge-number"],
    hidden: true,
  },
];

export const CATEGORY_LABEL: Record<ToolCategory, string> = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category.label])
) as Record<ToolCategory, string>;

export function partitionCategoryTools<T extends { id: string }>(
  tools: T[],
  featuredIds: string[] = []
): { featured: T[]; rest: T[] } {
  const byId = new Map(tools.map((t) => [t.id, t]));
  const featured: T[] = [];
  const seen = new Set<string>();
  for (const id of featuredIds) {
    const item = byId.get(id);
    if (item) {
      featured.push(item);
      seen.add(id);
    }
  }
  const rest = tools.filter((t) => !seen.has(t.id));
  if (!featured.length) {
    return { featured: rest.slice(0, 3), rest: rest.slice(3) };
  }
  return { featured, rest };
}
