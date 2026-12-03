import { en, type Dictionary, type TranslationKey } from "./dictionaries/en";
import { hi } from "./dictionaries/hi";
import type { Locale } from "@/lib/types";

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  hi: { ...en, ...hi },
};

export const LOCALES: { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
];

export type { TranslationKey };
