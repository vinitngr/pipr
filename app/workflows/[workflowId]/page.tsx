import type { Metadata } from "next";
import { ArrowLeft, Pencil, ShieldCheck } from "lucide-react";
import { getWorkflow, workflowManifest } from "@/lib/tools/registry";
import { toClientManifest } from "@/lib/tools/display";
import { WorkflowRunner } from "@/components/runner/WorkflowRunner";
import { DeferredWorkflowPage } from "@/components/workflows/DeferredWorkflowPage";
import { Icon } from "@/lib/icons";
import { LinkButton } from "@/components/ui/link-button";
import { StarButton } from "@/components/tools/StarButton";
import { breadcrumbJsonLd, pageSocialMetadata } from "@/lib/seo";

interface PageProps {
  params: Promise<{ workflowId: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { workflowId } = await params;
  const workflow = getWorkflow(workflowId);
  if (!workflow)
    return { title: "Workflow not found", robots: { index: false } };
  const path = `/workflows/${encodeURIComponent(workflowId)}`;
  return {
    title: workflow.name,
    description: workflow.desc,
    alternates: { canonical: path },
    ...pageSocialMetadata({
      title: `${workflow.name} · Pipr`,
      description: workflow.desc,
      path,
    }),
  };
}

export default async function WorkflowPage({ params }: PageProps) {
  const { workflowId } = await params;
  const workflow = getWorkflow(workflowId);
  if (!workflow) return <DeferredWorkflowPage workflowId={workflowId} />;
  const manifest = workflowManifest(workflow);
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Workflows", path: "/workflows" },
    { name: workflow.name, path: `/workflows/${encodeURIComponent(workflowId)}` },
  ]);

  return (
    <div className="flex flex-col">
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3">
          <LinkButton
            variant="ghost"
            size="icon-sm"
            href="/workflows"
            aria-label="Back to all workflows"
          >
            <ArrowLeft className="size-4" />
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
                {workflow.builtin ? "Built-in" : "Custom"} · {workflow.nodes.length} steps
              </span>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {workflow.desc}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-[11px] font-medium text-teal-700 dark:text-teal-300 md:inline-flex">
              <ShieldCheck className="size-3" />
              Private &amp; local
            </span>
            <StarButton
              kind="workflow"
              refId={`wf:${workflow.id}`}
            />
            <LinkButton
              variant="outline"
              size="sm"
              href={`/workflows/${workflow.id}/edit`}
            >
              <Pencil className="size-3.5" />
              Edit workflow
            </LinkButton>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
        <WorkflowRunner
          workflow={workflow}
          manifest={toClientManifest(manifest)}
          hideHeader
        />
      </div>
    </div>
  );
}
