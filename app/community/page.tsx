import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { CommunityBrowser } from "@/components/community/CommunityBrowser";

export const metadata = { title: "Community" };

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
