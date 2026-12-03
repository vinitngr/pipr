import { getWorkflow } from "@/lib/tools/registry";
import { WorkflowEditor } from "@/components/editor/WorkflowEditor";
import { DeferredWorkflowEditor } from "@/components/workflows/DeferredWorkflowEditor";

interface PageProps {
  params: Promise<{ workflowId: string }>;
  searchParams: Promise<{ tool?: string; start?: string }>;
}

export default async function WorkflowEditorPage({
  params,
  searchParams,
}: PageProps) {
  const { workflowId } = await params;
  const { tool, start } = await searchParams;
  if (workflowId === "new") {
    return (
      // Keyed by the tool so switching tools remounts the editor with a
      // fresh canvas — otherwise the previous template stays on screen.
      <WorkflowEditor
        key={tool ?? "blank"}
        mode="create"
        startTool={tool}
        startType={start as "input" | "output" | undefined}
      />
    );
  }
  const workflow = getWorkflow(workflowId);
  // User workflows live in this browser's storage, invisible to the server —
  // defer to the client loader (which shows a friendly miss message).
  if (!workflow) return <DeferredWorkflowEditor key={workflowId} workflowId={workflowId} />;
  return <WorkflowEditor key={workflowId} mode="edit" initialWorkflow={workflow} />;
}
