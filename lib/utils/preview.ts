/**
 * Wrap preview HTML in a real document: fragments otherwise render in quirks
 * mode, and relative asset URLs (stylesheets, images) fail on `about:srcdoc`.
 * A <base href="/"> makes `styles.css` resolve against the app, so previews
 * keep their styling. Scripts stay blocked by the sandbox.
 */
export function previewDocument(html: string): string {
  if (/<base\s/i.test(html)) return html;
  const base = '<base href="/">';
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${base}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(
      /<html[^>]*>/i,
      (match) => `${match}<head>${base}</head>`
    );
  }
  return `<!DOCTYPE html><html><head>${base}<meta charset="utf-8"></head><body>${html}</body></html>`;
}
