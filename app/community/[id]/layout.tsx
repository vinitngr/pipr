import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { communityEnabled } from "@/lib/server/features";
import { communityConfigured, getDb } from "@/lib/server/db";
import { shapeWorkflow } from "@/lib/server/community";
import { users, workflows } from "@/lib/server/schema";
import { pageSocialMetadata } from "@/lib/seo";

interface LayoutProps {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}

/**
 * Metadata for a published community workflow. The page itself is a client
 * component, so this server layout supplies the title, description, canonical
 * URL and social preview from the public row.
 */
export async function generateMetadata({
  params,
}: LayoutProps): Promise<Metadata> {
  const { id } = await params;
  const canonical = `/community/${id}`;
  const fallback: Metadata = {
    title: "Community workflow",
    alternates: { canonical },
  };

  if (!communityEnabled || !communityConfigured()) return fallback;

  try {
    const db = getDb();
    if (!db) return fallback;

    const [row] = await db
      .select({
        w: workflows,
        u: { login: users.login, name: users.name, avatarUrl: users.avatarUrl },
      })
      .from(workflows)
      .innerJoin(users, eq(users.id, workflows.userId))
      .where(eq(workflows.id, id))
      .limit(1);

    if (!row || !row.w.isPublic) {
      return {
        title: "Workflow not found",
        robots: { index: false, follow: false },
      };
    }

    const workflow = shapeWorkflow(row.w, row.u, false);
    const description =
      workflow.description ||
      `${workflow.title} — a community-built workflow for Pipr. Inspect its inputs and outputs, then fork it to your device.`;

    const social = pageSocialMetadata({
      title: `${workflow.title} · Pipr`,
      description,
      path: canonical,
    });

    return {
      title: workflow.title,
      description,
      alternates: { canonical },
      ...social,
      // Prefer the workflow's own cover image when it has a public one.
      ...(workflow.coverUrl
        ? {
            openGraph: { ...social.openGraph, images: [workflow.coverUrl] },
            twitter: { ...social.twitter, images: [workflow.coverUrl] },
          }
        : {}),
    };
  } catch {
    return fallback;
  }
}

export default function CommunityWorkflowLayout({
  children,
}: LayoutProps) {
  return children;
}
