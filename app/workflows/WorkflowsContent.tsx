"use client";

import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { ToolGrid } from "@/components/tools/ToolCard";
import { UserWorkflowsList } from "@/components/workflows/UserWorkflowsList";
import { listManifests } from "@/lib/tools/registry";
import { LinkButton } from "@/components/ui/link-button";
import { Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function WorkflowsContent() {
  const { t } = useI18n();
  const builtin = listManifests()
    .filter((m) => m.kind === "workflow" && m.id.startsWith("wf:bw-"))
    .map((m) => m.id);

  return (
    <PageContainer>
      <PageHeader
        title={t("workflows.title")}
        description={t("workflows.subtitle")}
        actions={
          <LinkButton href="/workflows/new/edit">
            <Plus />
            {t("workflows.new")}
          </LinkButton>
        }
      />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold">{t("workflows.mine")}</h2>
        <UserWorkflowsList />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">{t("workflows.builtin")}</h2>
        {builtin.length ? (
          <ToolGrid ids={builtin} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("workflows.noBuiltin")}</p>
        )}
      </section>
    </PageContainer>
  );
}
