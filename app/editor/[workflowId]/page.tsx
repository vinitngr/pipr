import { redirect } from "next/navigation";

interface PageProps {
  params: Promise<{ workflowId: string }>;
}

export default async function EditorRedirect({ params }: PageProps) {
  const { workflowId } = await params;
  redirect(`/workflows/${workflowId}/edit`);
}
