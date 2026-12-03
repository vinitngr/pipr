import type { AccentName } from "@/lib/types";

export interface AccentPreset {
  id: AccentName;
  label: string;
}

export const ACCENTS: AccentPreset[] = [
  { id: "neutral", label: "Graphite" },
  { id: "blue", label: "Blue" },
  { id: "indigo", label: "Indigo" },
  { id: "emerald", label: "Emerald" },
  { id: "violet", label: "Violet" },
  { id: "rose", label: "Rose" },
  { id: "amber", label: "Amber" },
];
