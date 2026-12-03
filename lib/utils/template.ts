import type { Value } from "@/lib/types";
import { asText, isBinary } from "@/lib/engine/values";
import { uuid } from "./id";

export interface TemplateOptions {
  now?: Date;
  uuidValue?: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Read a nested value using dot/bracket paths: `a.pages`, `items[0].name`. */
export function getPath(value: unknown, path: string): unknown {
  const parts = String(path ?? "")
    .split(/[.[\]]+/)
    .filter(Boolean);
  let current: unknown = value;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/**
 * Replace `{token}` placeholders. Built-ins: `date`, `time`, `uuid`; any
 * other path is resolved against `vars`, including nested lists and binaries
 * (`{file.size}` = byte length).
 */
export function renderTemplate(
  template: string | number | null | undefined,
  vars: Record<string, unknown> = {},
  options: TemplateOptions = {}
): string {
  const now = options.now ?? new Date();
  const all: Record<string, unknown> = {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    ...vars,
  };

  // Accepts both {a} and {{a}} — double braces are a common habit from
  // templating languages and mean the same thing here.
  return String(template ?? "").replace(/\{\{?([\w.]+)\}?\}/g, (match, path: string) => {
    if (path === "uuid") return options.uuidValue ?? uuid();
    let value: unknown = all;
    for (const key of path.split(".")) {
      if (value === null || value === undefined) break;
      if (isBinary(value) && key === "size") {
        value = value.bytes.length;
      } else if (typeof value === "object") {
        value = (value as Record<string, unknown>)[key];
      } else {
        value = undefined;
      }
    }
    return value === undefined ? match : asText(value as Value);
  });
}
