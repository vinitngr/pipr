import { redirect } from "next/navigation";

interface PageProps {
  params: Promise<{ workflowId: string }>;
}

export default async function WorkflowRunRedirect({ params }: PageProps) {
  const { workflowId } = await params;
  redirect(`/workflows/${workflowId}`);
}
