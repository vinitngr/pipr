"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Boxes,
  GitFork,
  Heart,
  Play,
  ShieldOff,
  Waypoints,
} from "lucide-react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CoverImage, CATEGORY_LABEL } from "@/components/community/CommunityCard";
import {
  CommunityGraphPreview,
  typeLabel,
} from "@/components/community/CommunityGraphPreview";
import { useSession } from "@/lib/hooks/useSession";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import {
  importCommunityWorkflow,
  type CommunityWorkflow,
} from "@/lib/community/import";
import { workflowManifest } from "@/lib/tools/registry";
import { resolvePorts } from "@/lib/engine/ports";
import type { CommunityGraph } from "@/lib/server/validate";
import type { StoredWorkflow } from "@/lib/types";
import { formatRelative } from "@/lib/utils/format";

function Author({ workflow }: { workflow: CommunityWorkflow }) {
  if (!workflow.author) return <span className="text-xs text-muted-foreground">Unknown</span>;
  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={workflow.author.avatar || "/file.svg"}
        alt={workflow.author.login}
        referrerPolicy="no-referrer"
        className="size-6 rounded-full border border-border object-cover"
      />
      <span className="text-sm">@{workflow.author.login}</span>
    </span>
  );
}

const MARKDOWN_CLASS =
  "max-w-3xl space-y-2 text-sm leading-6 [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px] [&_h1]:mt-4 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:text-sm [&_h3]:font-semibold [&_hr]:border-border [&_img]:max-w-full [&_li]:ml-4 [&_li]:list-disc [&_ol>li]:ml-4 [&_ol>li]:list-decimal [&_p]:leading-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:text-xs [&_strong]:font-semibold [&_ul]:list-disc";

export default function CommunityWorkflowPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, ready } = useSession();
  const { save, workflows } = useWorkflows();

  const [state, setState] = useState<{
    workflow: CommunityWorkflow;
    graph: CommunityGraph;
    stored: StoredWorkflow;
    isOwner: boolean;
  } | undefined>();
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/community/workflows/${params.id}`);
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = (await res.json()) as {
          workflow: CommunityWorkflow;
          isOwner: boolean;
        };
        const imported = importCommunityWorkflow({
          ...data.workflow,
          data: data.workflow.data,
        });
        if (!imported.ok) {
          setNotFound(true);
          return;
        }
        setState({
          workflow: data.workflow,
          graph: {
            nodes: imported.workflow.nodes as CommunityGraph["nodes"],
            edges: imported.workflow.edges as CommunityGraph["edges"],
          },
          stored: imported.workflow,
          isOwner: data.isOwner,
        });
        setLikes(data.workflow.likes);
        setLiked(data.workflow.likedByMe);
      } catch {
        setNotFound(true);
      }
    })();
  }, [params.id]);

  const fork = async () => {
    if (!state?.workflow.data || busy) return;
    setBusy(true);
    try {
      // Already forked on this device? Reuse that copy instead of duplicating.
      const existing = workflows.find(
        (w) => w.forkedFrom?.id === workflow.id || w.publishedId === workflow.id
      );
      if (existing) {
        router.push(`/workflows/${existing.id}`);
        return;
      }
      const imported = importCommunityWorkflow(
        { ...state.workflow, data: state.workflow.data },
        { asOwner: state.isOwner }
      );
      if (!imported.ok) {
        toast.error(imported.error);
        return;
      }
      await save(imported.workflow);
      toast.success("Added to your workflows");
      router.push(`/workflows/${imported.workflow.id}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = async () => {
    if (!user) {
      toast.info("Sign in to like workflows");
      return;
    }
    const res = await fetch(`/api/community/workflows/${params.id}/like`, {
      method: "POST",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { liked: boolean; likes: number };
    setLiked(data.liked);
    setLikes(data.likes);
  };

  if (notFound) {
    return (
      <PageContainer>
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            This workflow doesn&apos;t exist or was set to private.
          </p>
          <Button variant="outline" size="sm" onClick={() => router.push("/community")}>
            <ArrowLeft /> Back to Community
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (!state) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-8 w-2/3 rounded-md" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </PageContainer>
    );
  }

  const workflow = state.workflow;
  const ports = resolvePorts(workflowManifest(state.stored).inputs, {});
  const outPorts = resolvePorts(workflowManifest(state.stored).outputs, {});

  return (
    <PageContainer>
      <Link
        href="/community"
        className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> Community
      </Link>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <CoverImage
          src={workflow.coverUrl}
          alt={workflow.title}
          className="aspect-[3/1] max-h-72 w-full border-b border-border"
        />
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-xl font-semibold tracking-tight">{workflow.title}</h1>
              <div className="flex flex-wrap items-center gap-3">
                <Author workflow={workflow} />
                <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                  {CATEGORY_LABEL[workflow.category] ?? "Other"}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Updated {formatRelative(new Date(workflow.updatedAt).getTime())}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleLike}
                className={liked ? "border-rose-500/40 text-rose-500" : undefined}
              >
                <Heart className={liked ? "fill-current" : undefined} />
                {likes}
              </Button>
              <Button size="sm" onClick={() => router.push(`/community/${workflow.id}/run`)}>
                <Play />
                Run
              </Button>
              <Button variant="outline" size="sm" onClick={() => void fork()} disabled={busy}>
                <GitFork />
                Fork to my device
              </Button>
            </div>
          </div>

          {workflow.description ? (
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
              {workflow.description}
            </p>
          ) : null}

          {workflow.docs ? (
            <div
              className={MARKDOWN_CLASS}
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(marked.parse(workflow.docs, { async: false }) as string),
              }}
            />
          ) : null}

          {workflow.tags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {workflow.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}

          {workflow.forkedFromId ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <GitFork className="size-3.5" /> Forked from another community workflow
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Boxes className="size-3.5" /> {workflow.nodeCount} node
              {workflow.nodeCount === 1 ? "" : "s"}
            </span>
            <span>{(workflow.sizeBytes / 1024).toFixed(1)} KB</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldOff className="size-3.5" /> Runs entirely on your device
            </span>
          </div>
        </div>
      </div>

      {/* Inputs / outputs — exactly what the runner will ask for and return. */}
      <section className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Inputs
          </h2>
          {ports.length ? (
            <div className="flex flex-wrap gap-1.5">
              {ports.map((port) => (
                <span
                  key={port.key}
                  className="rounded-md border border-border bg-background px-2 py-1 text-[11px]"
                >
                  <span className="font-medium">{port.label}</span>
                  <span className="ml-1.5 text-muted-foreground">
                    {typeLabel(port.type)}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Runs as-is — nothing to fill in.</p>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Outputs
          </h2>
          {outPorts.length ? (
            <div className="flex flex-wrap gap-1.5">
              {outPorts.map((port) => (
                <span
                  key={port.key}
                  className="rounded-md border border-border bg-background px-2 py-1 text-[11px]"
                >
                  <span className="font-medium">{port.label}</span>
                  <span className="ml-1.5 text-muted-foreground">
                    {typeLabel(port.type)}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No outputs wired.</p>
          )}
        </div>
      </section>

      {/* Read-only graph — see the shape before you fork. */}
      <section className="mt-5">
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          <Waypoints className="size-3.5" /> The graph
        </h2>
        <CommunityGraphPreview graph={state.graph} />
      </section>
    </PageContainer>
  );
}
