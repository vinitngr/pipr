/**
 * Shared per-category accent styles. The sidebar, tool cards and the workflow
 * editor palette all use the same palette so a category reads the same
 * everywhere.
 */
export interface CategoryStyle {
  /** Very light background wash for a group container. */
  tint: string;
  /** Icon chip: border + background + text. */
  chip: string;
  /** Foreground text colour. */
  text: string;
  /** Solid dot / bar colour. */
  dot: string;
}

export const CATEGORY_STYLE: Record<string, CategoryStyle> = {
  pdf: {
    tint: "bg-[#f43f5e]/[0.06]",
    chip: "border-[#f43f5e]/25 bg-[#f43f5e]/10 text-[#f43f5e]",
    text: "text-[#f43f5e]",
    dot: "bg-[#f43f5e]",
  },
  generators: {
    tint: "bg-[#f59e0b]/[0.07]",
    chip: "border-[#f59e0b]/30 bg-[#f59e0b]/10 text-[#b45309] dark:text-[#fbbf24]",
    text: "text-[#b45309] dark:text-[#fbbf24]",
    dot: "bg-[#f59e0b]",
  },
  text: {
    tint: "bg-[#0ea5e9]/[0.06]",
    chip: "border-[#0ea5e9]/25 bg-[#0ea5e9]/10 text-[#0284c7] dark:text-[#38bdf8]",
    text: "text-[#0284c7] dark:text-[#38bdf8]",
    dot: "bg-[#0ea5e9]",
  },
  math: {
    tint: "bg-[#10b981]/[0.06]",
    chip: "border-[#10b981]/25 bg-[#10b981]/10 text-[#047857] dark:text-[#34d399]",
    text: "text-[#047857] dark:text-[#34d399]",
    dot: "bg-[#10b981]",
  },
  security: {
    tint: "bg-[#6366f1]/[0.06]",
    chip: "border-[#6366f1]/25 bg-[#6366f1]/10 text-[#4f46e5] dark:text-[#818cf8]",
    text: "text-[#4f46e5] dark:text-[#818cf8]",
    dot: "bg-[#6366f1]",
  },
  files: {
    tint: "bg-[#14b8a6]/[0.06]",
    chip: "border-[#14b8a6]/25 bg-[#14b8a6]/10 text-[#0f766e] dark:text-[#2dd4bf]",
    text: "text-[#0f766e] dark:text-[#2dd4bf]",
    dot: "bg-[#14b8a6]",
  },
  workflows: {
    tint: "bg-[#8b5cf6]/[0.06]",
    chip: "border-[#8b5cf6]/25 bg-[#8b5cf6]/10 text-[#7c3aed] dark:text-[#a78bfa]",
    text: "text-[#7c3aed] dark:text-[#a78bfa]",
    dot: "bg-[#8b5cf6]",
  },
  basics: {
    tint: "bg-slate-500/[0.06]",
    chip: "border-slate-500/20 bg-slate-500/10 text-slate-600 dark:text-slate-300",
    text: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-500",
  },
};

export function categoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLE[category] ?? CATEGORY_STYLE.basics;
}
