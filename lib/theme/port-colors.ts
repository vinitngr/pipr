import type { ValueType } from "@/lib/types";

export const PORT_STYLES: Record<ValueType, string> = {
  pdf: "border-type-pdf/35 bg-type-pdf/10 text-type-pdf",
  image: "border-type-image/35 bg-type-image/10 text-type-image",
  file: "border-type-file/35 bg-type-file/10 text-type-file",
  text: "border-type-text/35 bg-type-text/10 text-type-text",
  number: "border-type-number/35 bg-type-number/10 text-type-number",
  boolean: "border-type-boolean/35 bg-type-boolean/10 text-type-boolean",
  json: "border-type-json/35 bg-type-json/10 text-type-json",
  any: "border-type-any/35 bg-type-any/10 text-type-any",
};

export function portStyle(type: string): string {
  return PORT_STYLES[(type.replace("[]", "") as ValueType) ?? "any"] ?? PORT_STYLES.any;
}

export const PORT_DOT: Record<ValueType, string> = {
  pdf: "bg-type-pdf",
  image: "bg-type-image",
  file: "bg-type-file",
  text: "bg-type-text",
  number: "bg-type-number",
  boolean: "bg-type-boolean",
  json: "bg-type-json",
  any: "bg-type-any",
};

export function portDot(type: string): string {
  return PORT_DOT[(type.replace("[]", "") as ValueType) ?? "any"] ?? PORT_DOT.any;
}
