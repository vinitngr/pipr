import { ToolsCatalog } from "@/components/tools/ToolsCatalog";
import { pageSocialMetadata } from "@/lib/seo";

const description =
  "Browse every PDF, text, security, media and automation tool in Pipr. Merge, split, secure, convert and compose documents locally on your device.";

export const metadata = {
  title: "Tools",
  description,
  alternates: { canonical: "/tools" },
  ...pageSocialMetadata({ title: "Tools · Pipr", description, path: "/tools" }),
};

export default function ToolsPage() {
  return <ToolsCatalog />;
}
