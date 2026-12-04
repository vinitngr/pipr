import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getManifest } from "@/lib/tools/registry";
import { CATEGORIES } from "@/lib/tools/categories";
import { CategoryGroupView } from "@/components/tools/CategoryGroupView";
import { manifestPorts, toClientManifest } from "@/lib/tools/display";
import { ToolRunner } from "@/components/runner/ToolRunner";
import { ToolDetailHeader } from "@/components/tools/ToolDetailHeader";
import { portTypeLabel } from "@/lib/utils/ports";
import { breadcrumbJsonLd, pageSocialMetadata } from "@/lib/seo";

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
      alternates: { canonical: `/tools/${category.id}` },
      ...pageSocialMetadata({
        title: `${category.label} Tools · Pipr`,
        description: category.description,
        path: `/tools/${category.id}`,
      }),
    };
  }
  const manifest = getManifest(id);
  if (!manifest) return { title: "Tool not found", robots: { index: false } };
  const path = `/tools/${encodeURIComponent(manifest.id)}`;
  return {
    title: manifest.name,
    description: manifest.description,
    alternates: { canonical: path },
    ...pageSocialMetadata({
      title: `${manifest.name} · Pipr`,
      description: manifest.description,
      path,
    }),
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
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Tools", path: "/tools" },
    { name: manifest.name, path: `/tools/${encodeURIComponent(manifest.id)}` },
  ]);

  return (
    <div className="flex flex-col">
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      <ToolDetailHeader
        id={manifest.id}
        name={manifest.name}
        description={manifest.description}
        icon={manifest.icon}
        kind={manifest.kind === "workflow" ? "workflow" : "tool"}
        inputCount={inputCount}
        outputLabel={outputLabel}
      />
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
