/**
 * Editor-only manifests that make up the "Basics" palette group. Everything
 * else that is `hidden` is an internal helper and stays out of the palette.
 */
export const BASIC_NODE_IDS = [
  "io.input",
  "io.output",
  "io.secret",
  "const.text",
  "const.number",
  "const.boolean",
  "math.calculate",
  "object.remap",
  "json.stringify",
  "json.parse",
  "list.length",
  "list.first",
  "list.last",
  "list.join",
  "list.reverse",
  "list.sort",
  "text.trim",
  "text.split",
  "text.contains",
  "text.lowercase",
  "text.uppercase",
  "date.now",
  "date.format",
  "code.js",
  "api.request",
  "convert.base64ToFile",
  "convert.fileToBase64",
] as const;

const BASIC_SET = new Set<string>(BASIC_NODE_IDS);

export function isBasicNode(id: string): boolean {
  return BASIC_SET.has(id);
}
