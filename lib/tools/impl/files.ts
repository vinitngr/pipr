import type { ParamValue, Value } from "@/lib/types";
import { asText, isBinary, listFromValue } from "@/lib/engine/values";
import { makeZip } from "@/lib/utils/zip";
import { baseName, ensureExtension, extension, sanitizeFileName } from "@/lib/utils/text";
import { renderTemplate } from "@/lib/utils/template";

export async function rename(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  if (!isBinary(inputs.file)) throw new Error("Expected a file");
  const file = inputs.file;
  const ext = extension(file.name);
  let name = sanitizeFileName(
    renderTemplate(String(params.pattern ?? "{name}-{date}"), {
      name: baseName(file.name),
      a: inputs.a,
    })
  );
  if (ext && !name.toLowerCase().endsWith(ext.toLowerCase())) name += ext;
  return { file: { ...file, name } };
}

export async function textFile(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const name = String(params.filename || "notes.txt");
  return {
    file: {
      kind: "file",
      name,
      mime: "text/plain",
      bytes: new TextEncoder().encode(asText(inputs.text)),
    },
  };
}

export async function zip(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const values: Value[] = Array.isArray(inputs.files) ? (inputs.files as Value[]) : [];
  const entries = values.map((value, index) =>
    isBinary(value)
      ? { name: value.name, bytes: value.bytes }
      : {
          name: `item-${index + 1}.txt`,
          bytes: new TextEncoder().encode(asText(value)),
        }
  );
  if (!entries.length) throw new Error("Nothing to zip");
  let name = String(params.filename || "bundle.zip");
  name = ensureExtension(name, ".zip");
  return {
    zip: {
      kind: "file",
      name,
      mime: "application/zip",
      bytes: makeZip(entries),
    },
  };
}

export async function pick(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const list = listFromValue(inputs.items);
  const index = Number(params.index) || 1;
  const value = list[index < 0 ? list.length + index : index - 1];
  if (value === undefined) {
    throw new Error(`No item at position ${index} (list has ${list.length})`);
  }
  return { item: value as Value };
}

export async function count(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  return { count: listFromValue(inputs.items).length };
}

/** Reads a file's bytes as UTF-8 text — the inverse of textFile. */
export async function readText(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  if (!isBinary(inputs.file)) throw new Error("Connect a file to read");
  const text = new TextDecoder().decode(inputs.file.bytes);
  return { text, size: inputs.file.bytes.length };
}

/** Filename plumbing: emits every part of a file for templating and routing. */
export async function fileInfo(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  if (!isBinary(inputs.file)) throw new Error("Connect a file to inspect");
  const file = inputs.file;
  const ext = extension(file.name).toLowerCase();
  return {
    name: file.name,
    stem: baseName(file.name),
    ext: ext.replace(/^\./, ""),
    mime: file.mime,
    size: file.bytes.length,
  };
}

/**
 * File viewer: passes the file through unchanged — the output panel renders
 * it (PDF, images, video, audio, text, JSON…). Useful as the last stop of a
 * workflow when you just want to look at a file.
 */
export async function view(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  if (!isBinary(inputs.file)) throw new Error("Connect a file to view");
  return { file: inputs.file };
}
