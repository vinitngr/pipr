"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Icon } from "@/lib/icons";
import { LinkButton } from "@/components/ui/link-button";
import { DeleteWorkflowButton } from "@/components/workflows/DeleteWorkflowButton";
import { WorkflowRunner } from "@/components/runner/WorkflowRunner";
import { getStorage } from "@/lib/storage";
import { registerUserWorkflow, workflowManifest } from "@/lib/tools/registry";
import { toClientManifest } from "@/lib/tools/display";
import type { StoredWorkflow } from "@/lib/types";

export function DeferredWorkflowPage({ workflowId }: { workflowId: string }) {
  const [workflow, setWorkflow] = useState<StoredWorkflow | null | undefined>(
    undefined
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stored = await getStorage().workflows.get(workflowId);
        if (cancelled) return;
        if (stored) {
          registerUserWorkflow(stored);
          setWorkflow(stored);
        } else {
          setWorkflow(null);
        }
      } catch {
        if (!cancelled) setWorkflow(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workflowId]);

  if (workflow === undefined) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" />
        Loading workflow…
      </div>
    );
  }
  if (workflow === null) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          That workflow isn&apos;t in this browser.
        </p>
        <LinkButton href="/workflows" size="sm" variant="outline">
          Back to workflows
        </LinkButton>
      </div>
    );
  }

  const manifest = workflowManifest(workflow);
  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3">
          <LinkButton
            variant="ghost"
            size="icon-sm"
            href="/workflows"
            aria-label="Back to all workflows"
          >
            <ShieldCheck className="size-4" />
          </LinkButton>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <Icon name={workflow.icon} className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight">
                {workflow.name}
              </h1>
              <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Custom · {workflow.nodes.length} steps
              </span>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {workflow.desc}
            </p>
          </div>
          <LinkButton
            variant="outline"
            size="sm"
            href={`/workflows/${workflow.id}/edit`}
          >
            Edit workflow
          </LinkButton>
          <DeleteWorkflowButton
            workflowId={workflow.id}
            workflowName={workflow.name}
          />
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:px-6">
        <WorkflowRunner
          workflow={workflow}
          manifest={toClientManifest(manifest)}
          hideHeader
        />
      </div>
    </div>
  );
}
