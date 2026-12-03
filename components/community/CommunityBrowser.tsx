"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clock, Search, Sparkles } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthButton } from "@/components/community/AuthButton";
import { CommunityCard, CATEGORY_LABEL } from "@/components/community/CommunityCard";
import { useSession } from "@/lib/hooks/useSession";
import { cn } from "@/lib/utils";
import type { CommunityWorkflow } from "@/lib/community/import";

const CATEGORIES = ["all", "pdf", "generators", "text", "files", "security", "ai", "other"];

export function CommunityBrowser() {
  const { user, ready } = useSession();
  const searchParams = useSearchParams();

  const [items, setItems] = useState<CommunityWorkflow[] | undefined>();
  const [notConfigured, setNotConfigured] = useState(false);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState(
    searchParams.get("category") ?? "all"
  );
  const [sort, setSort] = useState<"new" | "top">("new");
  const [authError, setAuthError] = useState<string | null>(
    searchParams.get("authError")
  );

  const load = useCallback(async () => {
    setItems(undefined);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (category !== "all") params.set("category", category);
      params.set("sort", sort);
      const res = await fetch(`/api/community/workflows?${params}`);
      if (res.status === 503) {
        setNotConfigured(true);
        setItems([]);
        return;
      }
      const data = (await res.json()) as { workflows?: CommunityWorkflow[] };
      setItems(data.workflows ?? []);
    } catch {
      setNotConfigured(true);
      setItems([]);
    }
  }, [q, category, sort]);

  // Debounced search + immediate reload on filter changes.
  useEffect(() => {
    const timer = setTimeout(() => void load(), q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, q]);

  if (notConfigured) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Community isn't set up on this instance"
        description="Add DATABASE_URL, AUTH_SECRET and GitHub OAuth keys to .env, then run bunx drizzle-kit push. Everything else keeps working locally."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search workflows…"
            className="pl-8"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSort(sort === "new" ? "top" : "new")}
        >
          {sort === "new" ? "Newest" : "Most liked"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs transition-colors",
              category === c
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {c === "all" ? "All" : (CATEGORY_LABEL[c] ?? c)}
          </button>
        ))}
      </div>

      {authError ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {authError === "not_configured"
            ? "Sign-in isn't configured on this instance — set the GitHub OAuth keys in .env."
            : "Sign-in failed. Please try again."}
        </p>
      ) : null}

      {ready && user ? null : ready ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            Sign in with GitHub only if you want to publish, like or fork —
            browsing needs no account.
          </p>
          <AuthButton />
        </div>
      ) : null}

      {items === undefined ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((workflow) => (
            <CommunityCard key={workflow.id} workflow={workflow} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Clock}
          title="Nothing published yet"
          description="Be the first — open any workflow you own, hit Publish, and it shows up here."
        />
      )}
    </div>
  );
}
