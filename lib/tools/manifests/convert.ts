import type { ToolManifest } from "../types";
import { checkbox, text } from "./helpers";
import { inferPortType } from "../impl/convert";

export const convertManifests: ToolManifest[] = [
  {
    id: "convert.base64ToFile",
    kind: "core",
    name: "Base64 → File",
    category: "text",
    description:
      "Decode a base64 string (with or without a data: URL prefix) into a file. Use this to turn API responses into a PDF for the rest of the workflow.",
    icon: "file-down",
    keywords: ["base64", "decode", "data url", "pdf"],
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "text", label: "Base64", type: "text" }],
    outputs: (params) => [
      {
        key: "file",
        label: "File",
        type: inferPortType(String(params.mime ?? "application/pdf")),
      },
    ],
    params: [
      text("mime", "MIME type", "application/pdf", {
        help: "Used when the input is plain base64. PDFs flow downstream as PDFs; image/* flows as image; anything else as a generic file.",
      }),
      text("filename", "Filename", "", {
        help: "Leave blank for a sensible default based on the MIME type.",
      }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/convert")).base64ToFile,
    }),
  },
  {
    id: "convert.fileToBase64",
    kind: "core",
    name: "File → Base64",
    category: "text",
    description:
      "Encode a file as base64 (optionally with a data: URL prefix) so it can be sent as JSON to an API.",
    icon: "file-up",
    keywords: ["base64", "encode", "upload"],
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "file", label: "File", type: "file" }],
    outputs: [{ key: "text", label: "Base64", type: "text" }],
    params: [
      checkbox(
        "dataUrl",
        "Prefix with data: URL",
        false,
        { help: "Adds data:<mime>;base64, in front — useful when uploading in JSON." }
      ),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/convert")).fileToBase64,
    }),
  },
];
