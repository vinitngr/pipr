import { redirect } from "next/navigation";

interface PageProps {
  searchParams: Promise<{ tool?: string; start?: string }>;
}

export default async function NewEditorPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const search = new URLSearchParams();
  if (params.tool) search.set("tool", params.tool);
  if (params.start) search.set("start", params.start);
  const query = search.toString();
  redirect(`/workflows/new/edit${query ? `?${query}` : ""}`);
}
