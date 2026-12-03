"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, GitFork, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkflowRunner } from "@/components/runner/WorkflowRunner";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import {
  importCommunityWorkflow,
  type CommunityWorkflow,
} from "@/lib/community/import";
import { workflowManifest, registerUserWorkflow } from "@/lib/tools/registry";
import { toClientManifest } from "@/lib/tools/display";
import { Icon } from "@/lib/icons";
import type { StoredWorkflow } from "@/lib/types";

/**
 * Runs a community workflow straight from the server copy — nothing is
 * saved on this device. The canonical shareable URL is /community/<uuid>.
 */
export default function CommunityRunPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { save, workflows } = useWorkflows();

  const [state, setState] = useState<
    { workflow: StoredWorkflow; raw: CommunityWorkflow; isOwner: boolean } | undefined
  >();
  const [notFound, setNotFound] = useState(false);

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
        const imported = importCommunityWorkflow(
          { ...data.workflow, data: data.workflow.data },
          { asOwner: data.isOwner }
        );
        if (!imported.ok) {
          setNotFound(true);
          return;
        }
        // In-memory copy only — the id is namespaced so runs and history
        // never collide with locally stored workflows.
        const stored: StoredWorkflow = {
          ...imported.workflow,
          id: `community-${data.workflow.id}`,
        };
        // Register the in-memory copy so wf:community-<id> resolves when
        // the runner executes it — nothing is written to storage.
        registerUserWorkflow(stored);
        setState({ workflow: stored, raw: data.workflow, isOwner: data.isOwner });
      } catch {
        setNotFound(true);
      }
    })();
  }, [params.id]);

  // useWorkflows.refresh() clears the user registry — re-register this
  // in-memory copy after every refresh so wf:community-<id> stays runnable.
  useEffect(() => {
    if (state) registerUserWorkflow(state.workflow);
  }, [state, workflows]);

  const fork = async () => {
    if (!state) return;
    const imported = importCommunityWorkflow(state.raw, { asOwner: state.isOwner });
    if (!imported.ok) {
      toast.error(imported.error);
      return;
    }
    await save(imported.workflow);
    toast.success("Added to your workflows");
    router.push(`/workflows/${imported.workflow.id}`);
  };

  if (notFound) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          This workflow doesn&apos;t exist or was set to private.
        </p>
        <Button variant="outline" size="sm" onClick={() => router.push("/community")}>
          <ArrowLeft /> Back to Community
        </Button>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-4 p-6">
        <Skeleton className="h-10 w-72 rounded-md" />
        <Skeleton className="h-[420px] w-full rounded-xl" />
      </div>
    );
  }

  const manifest = toClientManifest(workflowManifest(state.workflow));

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3">
          <Link
            href={`/community/${params.id}`}
            aria-label="Back to the workflow page"
            className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="inline-flex size-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="size-4" />
            </span>
          </Link>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <Icon name={state.workflow.icon} className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight">
              {state.workflow.name}
            </h1>
            {state.raw.author ? (
              <p className="truncate text-xs text-muted-foreground">
                by @{state.raw.author.login}
              </p>
            ) : null}
          </div>
          <Button variant="outline" size="sm" onClick={() => void fork()}>
            <GitFork />
            Fork to my device
          </Button>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
        <WorkflowRunner
          workflow={state.workflow}
          manifest={manifest}
          hideHeader
        />
      </div>
    </div>
  );
}
