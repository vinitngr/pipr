"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { ToolGrid } from "@/components/tools/ToolCard";
import { LinkButton } from "@/components/ui/link-button";
import { useWorkflows } from "@/lib/hooks/useWorkflows";

export function UserWorkflowsList() {
  const { workflows, ready } = useWorkflows();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted || !ready) {
    return (
      <p className="text-sm text-muted-foreground">
        You haven&apos;t created any workflows yet.
      </p>
    );
  }
  if (!workflows.length) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-muted/20 p-6">
        <p className="text-sm text-muted-foreground">
          You haven&apos;t created any workflows yet.
        </p>
        <LinkButton href="/workflows/new/edit" size="sm">
          <Plus />
          New workflow
        </LinkButton>
      </div>
    );
  }
  // Newest first so the freshly-saved workflow stays on top.
  const sorted = [...workflows].sort((a, b) => b.updatedAt - a.updatedAt);
  return <ToolGrid ids={sorted.map((workflow) => `wf:${workflow.id}`)} />;
}
