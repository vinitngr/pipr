import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { ToolGrid } from "@/components/tools/ToolCard";
import { UserWorkflowsList } from "@/components/workflows/UserWorkflowsList";
import { listManifests } from "@/lib/tools/registry";
import { LinkButton } from "@/components/ui/link-button";
import { Plus } from "lucide-react";

export const metadata = { title: "Workflows" };

export default function WorkflowsPage() {
  const builtin = listManifests()
    .filter((m) => m.kind === "workflow" && m.id.startsWith("wf:bw-"))
    .map((m) => m.id);

  return (
    <PageContainer>
      <PageHeader
        title="Workflows"
        description="Built-in workflows are made from core tools. Your workflows can nest built-ins and other workflows."
        actions={
          <LinkButton href="/workflows/new/edit">
            <Plus />
            New workflow
          </LinkButton>
        }
      />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold">My workflows</h2>
        <UserWorkflowsList />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Built-in</h2>
        {builtin.length ? (
          <ToolGrid ids={builtin} />
        ) : (
          <p className="text-sm text-muted-foreground">No built-in workflows yet.</p>
        )}
      </section>
    </PageContainer>
  );
}
