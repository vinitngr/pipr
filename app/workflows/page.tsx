import { WorkflowsContent } from "./WorkflowsContent";
import { pageSocialMetadata } from "@/lib/seo";

const description =
  "Ready-made and custom document workflows. Chain PDF tools into repeatable pipelines that run entirely in your browser.";

export const metadata = {
  title: "Workflows",
  description,
  alternates: { canonical: "/workflows" },
  ...pageSocialMetadata({
    title: "Workflows · Pipr",
    description,
    path: "/workflows",
  }),
};

export default function WorkflowsPage() {
  return <WorkflowsContent />;
}
