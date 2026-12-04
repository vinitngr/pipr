import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/tools/categories";
import { listManifests } from "@/lib/tools/registry";
import { communityEnabled } from "@/lib/server/features";
import { absoluteUrl } from "@/lib/seo";

/** Public routes that are always safe to index. */
const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/tools", changeFrequency: "weekly", priority: 0.9 },
  { path: "/workflows", changeFrequency: "weekly", priority: 0.8 },
  { path: "/pdf-editor", changeFrequency: "monthly", priority: 0.8 },
];

/** Stable per server start — avoids claiming the site changed on every crawl. */
const LAST_MODIFIED = new Date();

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = LAST_MODIFIED;

  const staticPages: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  if (communityEnabled) {
    staticPages.push({
      url: absoluteUrl("/community"),
      lastModified,
      changeFrequency: "daily",
      priority: 0.7,
    });
  }

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.filter(
    (category) => !category.hidden
  ).map((category) => ({
    url: absoluteUrl(`/tools/${category.id}`),
    lastModified,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const catalogPages: MetadataRoute.Sitemap = listManifests().map((manifest) => ({
    url: absoluteUrl(
      manifest.kind === "workflow"
        ? `/workflows/${manifest.id.replace(/^wf:/, "")}`
        : `/tools/${encodeURIComponent(manifest.id)}`
    ),
    lastModified,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticPages, ...categoryPages, ...catalogPages];
}
