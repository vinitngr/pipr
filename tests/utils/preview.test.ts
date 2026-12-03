import { describe, expect, it } from "vitest";
import { previewDocument } from "@/lib/utils/preview";

describe("utils/preview", () => {
  it("wraps fragments in a full document with base", () => {
    const doc = previewDocument('<div class="box">Hi</div>');
    expect(doc.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(doc).toContain('<base href="/">');
    expect(doc).toContain('<div class="box">Hi</div>');
  });

  it("injects base into an existing head", () => {
    const doc = previewDocument(
      "<!DOCTYPE html><html><head><style>body{color:red}</style></head><body></body></html>"
    );
    expect(doc).toContain("<head><base href=");
    expect(doc).toContain("<style>body{color:red}</style>");
  });

  it("injects a head when the document lacks one", () => {
    const doc = previewDocument("<html><body>x</body></html>");
    expect(doc).toContain("<html><head><base href=");
  });

  it("leaves documents that already define base untouched", () => {
    const html = '<!DOCTYPE html><html><head><base href="/x/"></head></html>';
    expect(previewDocument(html)).toBe(html);
  });
});
