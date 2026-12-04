import type { Metadata } from "next";

/**
 * Central SEO configuration.
 *
 * `NEXT_PUBLIC_SITE_URL` is used for absolute URLs in metadata, Open Graph
 * tags, the sitemap and robots.txt. It is public because those values are
 * rendered into the page HTML. On Vercel we fall back to the production URL.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;

  return "https://pipr.app";
}

export const siteUrl = resolveSiteUrl();

export const siteConfig = {
  name: "Pipr",
  url: siteUrl,
  title: "Pipr — PDF tools and workflows",
  description:
    "A local-first PDF toolkit and workflow studio. Merge, split, secure and number documents without uploading them.",
  shortDescription:
    "Local-first PDF toolkit and workflow studio. Your files never leave your device.",
  keywords: [
    "PDF tools",
    "PDF editor",
    "merge PDF",
    "split PDF",
    "compress PDF",
    "secure PDF",
    "watermark PDF",
    "number PDF pages",
    "PDF workflow",
    "PDF automation",
    "local-first",
    "privacy",
    "browser PDF tools",
    "no upload PDF",
  ],
  locale: "en_US",
} as const;

export function absoluteUrl(path = "/"): string {
  return new URL(path, `${siteUrl}/`).toString();
}

const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Pipr — Local-first PDF tools and workflows",
};

/**
 * Full Open Graph + Twitter metadata for a page.
 *
 * Next.js replaces the whole `openGraph` object when a child route defines it,
 * which would drop the generated image and fall back to the root Twitter card.
 * This keeps title, description, canonical URL and the image in sync.
 */
export function pageSocialMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Required<Pick<Metadata, "openGraph" | "twitter">> {
  return {
    openGraph: {
      type: "website",
      url: path,
      siteName: siteConfig.name,
      title,
      description,
      locale: siteConfig.locale,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

/** JSON-LD breadcrumbs for a nested page (e.g. Tools → Merge PDFs). */
export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** JSON-LD for the product itself, injected once in the root layout. */
export const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  url: siteUrl,
  description: siteConfig.description,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "Merge, split, reorder and rotate PDFs",
    "Password-protect and secure documents",
    "Add page numbers, watermarks and stamps",
    "Build reusable document workflows",
    "Preview and edit PDF pages visually",
    "Runs locally in your browser — files are never uploaded",
  ],
} as const;
