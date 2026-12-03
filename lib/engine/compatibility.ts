import type { PortType } from "@/lib/types";
import { baseType, isListType } from "./values";

/** Exact port compatibility rules from the prototype, plus list handling. */
export function areTypesCompatible(
  output: PortType | string,
  input: PortType | string
): boolean {
  if (input === "any" || output === "any") return true;
  const outputList = isListType(output);
  const inputList = isListType(input);
  const ob = baseType(output);
  const ib = baseType(input);
  const ok =
    ob === ib ||
    ib === "any" ||
    ob === "any" ||
    (ib === "file" && (ob === "pdf" || ob === "image")) ||
    (ib === "text" && (ob === "number" || ob === "boolean"));
  if (!ok) return false;
  return inputList ? true : !outputList;
}

export function canFeed(
  output: PortType | string,
  input: PortType | string
): boolean {
  return areTypesCompatible(output, input);
}
