"use client";

import { cn } from "@/lib/utils";
import { CATEGORIES } from "@/lib/tools/categories";
import { useI18n } from "@/lib/i18n";

export type CategoryFilter = "all" | "workflow" | (typeof CATEGORIES)[number]["id"];

export function CategoryNav({
  value,
  onChange,
  counts,
}: {
  value: CategoryFilter;
  onChange: (value: CategoryFilter) => void;
  counts?: Partial<Record<CategoryFilter, number>>;
}) {
  const { t, tCategory } = useI18n();
  const items: { id: CategoryFilter; label: string }[] = [
    { id: "all", label: t("common.all") },
    ...CATEGORIES.filter((category) => !category.hidden).map((category) => ({
      id: category.id as CategoryFilter,
      label: tCategory(category.id, category.label),
    })),
    { id: "workflow", label: t("common.workflows") },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1">
      {items.map((item) => {
        const active = value === item.id;
        const count = counts?.[item.id];
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-pressed={active}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
              active
                ? "border-foreground/20 bg-accent text-accent-foreground"
                : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            {item.label}
            {typeof count === "number" ? (
              <span
                className={cn(
                  "rounded-sm px-1 font-mono text-[10px]",
                  active ? "bg-background/70" : "bg-muted"
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
