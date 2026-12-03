import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, ShieldCheck } from "lucide-react";
import { getManifest } from "@/lib/tools/registry";
import { CATEGORIES } from "@/lib/tools/categories";
import { CategoryGroupView } from "@/components/tools/CategoryGroupView";
import { manifestPorts, toClientManifest } from "@/lib/tools/display";
import { ToolRunner } from "@/components/runner/ToolRunner";
import { Icon } from "@/lib/icons";
import { LinkButton } from "@/components/ui/link-button";
import { StarButton } from "@/components/tools/StarButton";
import { portTypeLabel } from "@/lib/utils/ports";

interface PageProps {
  params: Promise<{ toolId: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { toolId } = await params;
  const id = decodeURIComponent(toolId);
  const category = CATEGORIES.find((c) => c.id === id);
  if (category) {
    return {
      title: `${category.label} Tools`,
      description: category.description,
    };
  }
  const manifest = getManifest(id);
  if (!manifest) return { title: "Tool not found" };
  return {
    title: manifest.name,
    description: manifest.description,
  };
}

export default function ToolDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={null}>
      <ToolDetail params={params} />
    </Suspense>
  );
}

async function ToolDetail({ params }: PageProps) {
  const { toolId } = await params;
  const id = decodeURIComponent(toolId);
  const category = CATEGORIES.find((c) => c.id === id);
  if (category) {
    return <CategoryGroupView categoryId={category.id} />;
  }
  const manifest = getManifest(id);
  if (!manifest) notFound();
  const ports = manifestPorts(manifest);
  const inputCount = ports.inputs.filter((p) => !p.isParam).length;
  const outputLabel = ports.outputs[0] ? portTypeLabel(ports.outputs[0].type) : null;

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3">
          <LinkButton
            variant="ghost"
            size="icon-sm"
            href="/tools"
            aria-label="Back to all tools"
          >
            <ArrowLeft className="size-4" />
          </LinkButton>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <Icon name={manifest.icon} className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight">
                {manifest.name}
              </h1>
              {outputLabel ? (
                <span className="hidden rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-flex">
                  {inputCount > 0 ? `Outputs ${outputLabel}` : outputLabel}
                </span>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {manifest.description}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-[11px] font-medium text-teal-700 dark:text-teal-300 md:inline-flex">
              <ShieldCheck className="size-3" />
              Private &amp; local
            </span>
            <StarButton
              kind={manifest.kind === "workflow" ? "workflow" : "tool"}
              refId={manifest.id}
            />
            <LinkButton
              variant="outline"
              size="sm"
              href={`/workflows/new/edit?tool=${encodeURIComponent(manifest.id)}`}
            >
              <Pencil className="size-3.5" />
              Use in workflow
            </LinkButton>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
        <ToolRunner
          manifest={toClientManifest(manifest)}
          source={`tool:${manifest.id}`}
          hideHeader
        />
      </div>
    </div>
  );
}
