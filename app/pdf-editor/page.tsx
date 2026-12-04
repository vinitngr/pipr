import type { Metadata } from "next";
import { PdfEditorApp } from "@/components/pdf-editor/PdfEditorApp";
import { pageSocialMetadata } from "@/lib/seo";

const description =
  "Edit PDF pages visually in your browser. Reorder, rotate, delete and merge pages without uploading your documents.";

export const metadata: Metadata = {
  title: "PDF Editor",
  description,
  alternates: { canonical: "/pdf-editor" },
  ...pageSocialMetadata({
    title: "PDF Editor · Pipr",
    description,
    path: "/pdf-editor",
  }),
};

export default function PdfEditorPage() {
  return <PdfEditorApp />;
}
