"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Sparkles,
  Workflow,
  Wrench,
  Plus,
} from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { PiprLogo } from "@/components/layout/PiprLogo";
import { ToolCard } from "@/components/tools/ToolCard";
import { LinkButton } from "@/components/ui/link-button";
import { useRuns } from "@/lib/hooks/useRuns";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { getManifest, listManifests } from "@/lib/tools/registry";
import { useI18n } from "@/lib/i18n";

export default function HomePage() {
  const { t } = useI18n();
  const { runs } = useRuns(6);
  const { items: savedItems } = useSavedContext();

  const all = useMemo(() => listManifests(), []);
  const pinned = useMemo(() => {
    const map = new Map(all.map((m) => [m.id, m]));
    return savedItems
      .map((item) => map.get(item.refId))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .slice(0, 6);
  }, [savedItems, all]);

  const categories = useMemo(
    () => all.filter((m) => m.kind === "core" && m.category === "pdf").slice(0, 6),
    [all]
  );

  const builtinWorkflows = useMemo(
    () =>
      all
        .filter((m) => m.kind === "workflow" && m.id.startsWith("wf:bw-"))
        .slice(0, 6),
    [all]
  );

  /** Distinct tools/workflows from recent runs — newest first. */
  const recentTools = useMemo(() => {
    const seen = new Set<string>();
    const out: typeof all = [];
    for (const run of runs) {
      const refId =
        run.toolId ?? (run.workflowId ? `wf:${run.workflowId}` : undefined);
      if (!refId || seen.has(refId)) continue;
      const manifest = getManifest(refId);
      if (!manifest) continue;
      seen.add(refId);
      out.push(manifest);
      if (out.length >= 6) break;
    }
    return out;
  }, [runs]);

  const stats = useMemo(
    () => [
      {
        href: "/tools",
        icon: Wrench,
        label: t("nav.tools"),
        value: all.filter((m) => m.kind === "core").length,
        accent: "text-rose-600 dark:text-rose-400",
      },
      {
        href: "/workflows",
        icon: Workflow,
        label: t("nav.workflows"),
        value: all.filter((m) => m.kind === "workflow").length,
        accent: "text-teal-600 dark:text-teal-400",
      },
      {
        href: "/history",
        icon: Clock,
        label: t("home.recentRuns"),
        value: runs.length,
        accent: "text-amber-600 dark:text-amber-400",
      },
    ],
    [all, runs.length, t]
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero — the first thing users see. */}
      <section className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-[#FAF8F5] via-background to-background dark:from-card dark:via-background dark:to-background">
        <div className="surface-grid absolute inset-0 opacity-60" aria-hidden />
        <div
          className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[#4ECDC4]/15 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-[#FFE66D]/20 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-24 top-1/2 size-56 -translate-y-1/2 rounded-full bg-[#FF6B6B]/10 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col gap-8 p-6 sm:p-9 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="max-w-2xl">
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-background/90 px-3 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur">
              <span className="size-2 rounded-full bg-[#FF6B6B]" />
              {t("home.heroBadge")}
            </span>
            <h1 className="text-3xl font-semibold leading-[1.12] tracking-tight sm:text-4xl lg:text-[2.6rem]">
              {t("home.title")}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-[15px] sm:leading-7">
              {t("home.subtitle")}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <LinkButton href="/tools" size="lg">
                <Wrench />
                {t("home.browseTools")}
              </LinkButton>
              <LinkButton href="/workflows/new/edit" variant="outline" size="lg">
                <Plus />
                {t("home.newWorkflow")}
              </LinkButton>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/70 pt-5">
              {stats.map((stat) => (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="group flex items-center gap-2.5"
                >
                  <stat.icon
                    className={`size-4 shrink-0 transition-transform group-hover:scale-110 ${stat.accent}`}
                  />
                  <span className="text-lg font-semibold tabular-nums tracking-tight">
                    {stat.value}
                  </span>
                  <span className="text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                    {stat.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div className="relative hidden shrink-0 items-center justify-center lg:flex">
            <div className="absolute size-48 rounded-full bg-[#4ECDC4]/10 blur-2xl" aria-hidden />
            <PiprLogo className="relative size-40 drop-shadow-md xl:size-44" />
          </div>
        </div>
      </section>

      <Section title={t("home.starred")} action={{ href: "/saved", label: t("common.view") }}>
        {pinned.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pinned.map((m) => (
              <ToolCard key={m.id} id={m.id} compact />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Sparkles}
            title={t("home.pinTitle")}
            description={t("home.pinDesc")}
          />
        )}
      </Section>

      <Section
        title={t("home.recentlyUsed")}
        action={{ href: "/history", label: t("home.history") }}
      >
        {recentTools.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentTools.map((m) => (
              <ToolCard key={m.id} id={m.id} compact />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Clock}
            title={t("home.nothingTitle")}
            description={t("home.nothingDesc")}
          />
        )}
      </Section>

      <Section
        title={t("home.popularTitle")}
        action={{ href: "/tools", label: t("home.allTools") }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((m) => (
            <ToolCard key={m.id} id={m.id} />
          ))}
        </div>
      </Section>

      <Section
        title={t("home.builtinTitle")}
        action={{ href: "/workflows", label: t("home.allWorkflows") }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {builtinWorkflows.map((m) => (
            <ToolCard key={m.id} id={m.id} />
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-semibold tracking-tight">
          {title}
          <span className="hidden h-px w-10 bg-border sm:block" aria-hidden />
        </h2>
        {action ? (
          <Link
            href={action.href}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {action.label}
            <ArrowRight className="size-3.5" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
