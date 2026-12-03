"use client";

// Community placeholder: publishing goes live with the online platform.
// People can already see what's coming — nothing is published yet.
import { PiprLogo } from "@/components/layout/PiprLogo";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";

export default function CommunityPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Community"
        description="Workflows shared by people who use Pipr."
      />
      <div className="flex min-h-[440px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
        <PiprLogo className="size-16 opacity-25 sm:size-20" />
        <h2 className="mt-6 text-xl font-semibold tracking-tight text-foreground/80">
          Coming soon
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground/80">
          Soon you&apos;ll publish your own workflows here — and install ones
          shared by others — right from the editor.
        </p>
      </div>
    </PageContainer>
  );
}
