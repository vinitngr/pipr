import { jsPDF } from "jspdf";
import type { BinaryValue } from "@/lib/types";
import { mkPdf } from "./document";

export interface HtmlRenderOptions {
  width?: number;
  height?: number;
  scale?: number;
  filename?: string;
  margin?: number;
}

/**
 * Render an HTML string to PDF via html2canvas-pro + jsPDF.
 * Everything happens in the browser; nothing leaves the device.
 */
export async function htmlToPdf(
  html: string,
  options: HtmlRenderOptions = {}
): Promise<BinaryValue> {
  const width = options.width ?? 794; // A4 @ 96dpi
  const height = options.height ?? 1123;
  const scale = options.scale ?? 2;
  const margin = options.margin ?? 0;

  const iframe = document.createElement("iframe");
  iframe.style.cssText = `position:fixed;left:-9999px;top:0;width:${width}px;height:${height}px;border:0;`;
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error("Could not access iframe document");
    doc.open();
    doc.write(
      `<!doctype html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;padding:0;background:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}
        body{width:${width - margin * 2}px;padding:${margin}px;box-sizing:border-box;}
      </style></head><body>${html}</body></html>`
    );
    doc.close();
    await new Promise((resolve) => setTimeout(resolve, 60));

    const html2canvas = (await import("html2canvas-pro")).default;
    const canvas = await html2canvas(doc.body, {
      scale,
      useCORS: true,
      backgroundColor: "#ffffff",
      width: width - margin * 2,
      height: Math.max(1, doc.body.scrollHeight || height),
      windowWidth: width - margin * 2,
    });

    const pdf = new jsPDF({
      unit: "pt",
      format: "a4",
      orientation: "portrait",
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let remaining = imgHeight;
    let position = 0;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    while (remaining > 0.5) {
      pdf.addImage(dataUrl, "JPEG", 0, position, imgWidth, imgHeight);
      remaining -= pageHeight;
      if (remaining > 0.5) {
        position -= pageHeight;
        pdf.addPage();
      }
    }

    const bytes = new Uint8Array(
      pdf.output("arraybuffer") as ArrayBuffer
    );
    return mkPdf(options.filename ?? "document.pdf", bytes);
  } finally {
    iframe.remove();
  }
}
