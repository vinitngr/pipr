import { marked } from "marked";
import { htmlToPdf } from "./html";

/**
 * Built-in styles for rendered markdown — clean document typography. The
 * user's extra CSS is appended after it, so any part (headings, tables, code,
 * quotes…) can be overridden from the tool's Styles field.
 */
export const MARKDOWN_BASE_CSS = `
*{box-sizing:border-box}
body{font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.65;color:#222226;}
h1,h2,h3,h4,h5,h6{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;line-height:1.25;color:#101014;margin:1.2em 0 .45em;}
h1{font-size:26px;border-bottom:2px solid #e4e4e8;padding-bottom:.25em;}
h2{font-size:20px;border-bottom:1px solid #ececf0;padding-bottom:.2em;}
h3{font-size:16px;}
h4,h5,h6{font-size:13px;}
p{margin:.55em 0;}
a{color:#2456c8;text-decoration:none;}
strong{color:#000;}
ul,ol{margin:.5em 0;padding-left:1.6em;}
li{margin:.25em 0;}
blockquote{margin:.8em 0;padding:.4em 1em;border-left:3px solid #d9d9de;color:#55555e;background:#fafafa;}
code{font-family:'SFMono-Regular',Consolas,monospace;font-size:.88em;background:#f2f2f4;border-radius:3px;padding:.12em .35em;}
pre{background:#f6f6f8;border:1px solid #e6e6ea;border-radius:6px;padding:10px 12px;overflow-x:auto;}
pre code{background:none;padding:0;}
table{border-collapse:collapse;width:100%;margin:.8em 0;}
th,td{border:1px solid #dcdce2;padding:6px 9px;text-align:left;}
th{background:#f4f4f6;font-family:system-ui,sans-serif;font-size:11px;letter-spacing:.4px;text-transform:uppercase;color:#55555e;}
tr:nth-child(even) td{background:#fafafb;}
hr{border:none;border-top:1px solid #dcdce2;margin:1.4em 0;}
img{max-width:100%;}
`;

/** Markdown → standalone HTML with the base styles plus the user's CSS. */
export function markdownToHtml(markdown: string, extraCss = ""): string {
  const body = marked.parse(String(markdown ?? ""), { async: false }) as string;
  const css = MARKDOWN_BASE_CSS + (extraCss ? `\n${extraCss}` : "");
  return `<style>${css}</style>${body}`;
}

export interface MarkdownPdfOptions {
  css?: string;
  filename?: string;
  margin?: number;
}

/** Markdown → styled PDF via the same HTML pipeline as html.toPdf. */
export async function markdownToPdf(
  markdown: string,
  options: MarkdownPdfOptions = {}
): Promise<import("@/lib/types").BinaryValue> {
  return htmlToPdf(markdownToHtml(markdown, options.css), {
    filename: options.filename || "document.pdf",
    margin: options.margin ?? 0,
  });
}
