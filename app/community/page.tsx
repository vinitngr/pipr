import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { CommunityBrowser } from "@/components/community/CommunityBrowser";
import { pageSocialMetadata } from "@/lib/seo";

const description =
  "Discover workflows published by the Pipr community. Fork any workflow to your device and make it yours.";

export const metadata = {
  title: "Community",
  description,
  alternates: { canonical: "/community" },
  ...pageSocialMetadata({
    title: "Community · Pipr",
    description,
    path: "/community",
  }),
};

export default function CommunityPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Community"
        description="Workflows published by people who use Pipr. Fork any of them to your device and make it yours."
      />
      <Suspense fallback={null}>
        <CommunityBrowser />
      </Suspense>
    </PageContainer>
  );
}
