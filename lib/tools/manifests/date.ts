import type { ToolManifest } from "../types";
import { select } from "./helpers";

export const dateManifests: ToolManifest[] = [
  {
    id: "date.now",
    kind: "core",
    name: "Now",
    category: "text",
    description: "The current time. Outputs ISO string, millisecond epoch, and a human text.",
    icon: "clock",
    runtime: "shared",
    hidden: true,
    inputs: [],
    outputs: [
      { key: "iso", label: "ISO", type: "text" },
      { key: "ms", label: "Epoch (ms)", type: "number" },
      { key: "text", label: "Human", type: "text" },
    ],
    params: [],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/date")).now,
    }),
  },
  {
    id: "date.format",
    kind: "core",
    name: "Format Date",
    category: "text",
    description: "Format a date string / timestamp into ISO, date, time or locale.",
    icon: "calendar",
    runtime: "shared",
    hidden: true,
    inputs: [{ key: "date", label: "Date", type: "text" }],
    outputs: [{ key: "text", label: "Formatted", type: "text" }],
    params: [
      select("format", "Format", ["iso", "date", "time", "locale"], "iso"),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/date")).format,
    }),
  },
];
