"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { LinkButton } from "@/components/ui/link-button";
import { WorkflowEditor } from "@/components/editor/WorkflowEditor";
import { getStorage } from "@/lib/storage";
import { registerUserWorkflow } from "@/lib/tools/registry";
import type { StoredWorkflow } from "@/lib/types";

/**
 * Client-side fallback for editing user workflows. They live in this
 * browser's IndexedDB, which the server render can't see — so the edit route
 * defers to this component once the workflow is loaded (mirroring
 * DeferredWorkflowPage for the run view).
 */
export function DeferredWorkflowEditor({ workflowId }: { workflowId: string }) {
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

  return <WorkflowEditor mode="edit" initialWorkflow={workflow} />;
}
