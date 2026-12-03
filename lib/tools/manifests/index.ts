import type { ToolManifest } from "../types";
import { apiManifests } from "./api";
import { codeManifests } from "./code";
import { convertManifests } from "./convert";
import { dateManifests } from "./date";
import { fileManifests } from "./files";
import { generatorManifests } from "./generators";
import { htmlManifests } from "./html";
import { ioManifests } from "./io";
import { jsonManifests } from "./json";
import { listManifests } from "./list";
import { markdownManifests } from "./markdown";
import { mathManifests } from "./math";
import { pdfManifests } from "./pdf";
import { remapManifests } from "./remap";
import { securityManifests } from "./security";
import { textManifests } from "./text";
import { textOpsManifests } from "./textOps";

/** Add new tools here (or in a new category module) — this is the barrel. */
export const coreManifests: ToolManifest[] = [
  ...ioManifests,
  ...pdfManifests,
  ...generatorManifests,
  ...htmlManifests,
  ...textManifests,
  ...textOpsManifests,
  ...mathManifests,
  ...remapManifests,
  ...jsonManifests,
  ...listManifests,
  ...dateManifests,
  ...codeManifests,
  ...fileManifests,
  ...markdownManifests,
  ...securityManifests,
  ...apiManifests,
  ...convertManifests,
];
