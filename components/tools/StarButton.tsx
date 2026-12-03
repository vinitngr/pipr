"use client";

import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { useI18n } from "@/lib/i18n";
import type { SavedKind } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StarButton({
  kind,
  refId,
  className,
  showLabel = false,
}: {
  kind: SavedKind;
  refId: string;
  className?: string;
  showLabel?: boolean;
}) {
  const { isSaved, toggle } = useSavedContext();
  const { t } = useI18n();
  const active = isSaved(kind, refId);

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? "sm" : "icon-sm"}
      aria-pressed={active}
      aria-label={active ? t("common.unstar") : t("common.star")}
      className={cn(
        "text-muted-foreground",
        active && "text-warning hover:text-warning",
        className
      )}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggle(kind, refId);
      }}
    >
      <Star className={cn(active && "fill-current")} />
      {showLabel ? (
        <span>{active ? t("common.unstar") : t("common.star")}</span>
      ) : null}
    </Button>
  );
}
