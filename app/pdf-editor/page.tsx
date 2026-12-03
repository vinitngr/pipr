import type { Metadata } from "next";
import { PdfEditorApp } from "@/components/pdf-editor/PdfEditorApp";

export const metadata = {
  title: "PDF Editor",
};

export default function PdfEditorPage() {
  return <PdfEditorApp />;
}
