"use client";

import Link from "next/link";
import { Heart, Workflow } from "lucide-react";
import { formatRelative } from "@/lib/utils/format";
import type { CommunityWorkflow } from "@/lib/community/import";
import { cn } from "@/lib/utils";

export const CATEGORY_LABEL: Record<string, string> = {
  pdf: "PDF",
  generators: "Generators",
  text: "Text & data",
  files: "Files",
  security: "Security",
  ai: "AI",
  other: "Other",
};

export function CoverImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          "grid w-full place-items-center bg-gradient-to-br from-primary/10 via-muted/40 to-muted/20",
          className
        )}
      >
        <Workflow className="size-8 text-muted-foreground/40" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={cn("object-cover", className)}
    />
  );
}

export function CommunityCard({ workflow }: { workflow: CommunityWorkflow }) {
  return (
    <Link
      href={`/community/${workflow.id}`}
      className="group block overflow-hidden rounded-xl border border-border bg-card outline-none transition-all hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CoverImage
        src={workflow.coverUrl}
        alt={workflow.title}
        className="aspect-[2/1] w-full border-b border-border"
      />
      <div className="space-y-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-sm font-semibold group-hover:underline">
            {workflow.title}
          </h3>
          {workflow.forkedFromId ? (
            <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
              fork
            </span>
          ) : null}
        </div>
        {workflow.description ? (
          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
            {workflow.description}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-1">
          <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {CATEGORY_LABEL[workflow.category] ?? "Other"}
          </span>
          {workflow.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-1">
          {workflow.author ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={workflow.author.avatar || "/file.svg"}
                alt={workflow.author.login}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-5 shrink-0 rounded-full border border-border object-cover"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                @{workflow.author.login}
              </span>
            </>
          ) : (
            <span className="flex-1" />
          )}
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Heart className="size-3.5" />
            {workflow.likes}
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground/70">
            {formatRelative(new Date(workflow.updatedAt).getTime())}
          </span>
        </div>
      </div>
    </Link>
  );
}
