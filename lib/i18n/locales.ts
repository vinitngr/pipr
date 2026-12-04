import { en, type Dictionary, type TranslationKey } from "./dictionaries/en";
import { hi } from "./dictionaries/hi";
import { zh } from "./dictionaries/zh";
import type { Locale } from "@/lib/types";

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  hi: { ...en, ...hi },
  zh: { ...en, ...zh },
};

export const LOCALES: { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
  { id: "zh", label: "中文" },
];

export type { TranslationKey };
