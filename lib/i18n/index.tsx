"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import type { Locale } from "@/lib/types";
import { usePreferences } from "@/lib/hooks/usePreferences";
import { DICTIONARIES } from "./locales";

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tToolName: (id: string, fallback: string) => string;
  tToolDesc: (id: string, fallback: string) => string;
  tCategory: (categoryId: string, fallback: string) => string;
  tLabel: (label: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { preferences, update } = usePreferences();
  const locale = preferences.locale;
  const dictionary = DICTIONARIES[locale] ?? DICTIONARIES.en;

  useEffect(() => {
    document.documentElement.lang =
      locale === "zh" ? "zh-CN" : locale === "hi" ? "hi" : "en";
  }, [locale]);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const template = dictionary[key] ?? DICTIONARIES.en[key] ?? key;
      if (!vars) return template;
      return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        vars[name] === undefined ? match : String(vars[name])
      );
    },
    [dictionary]
  );

  const tToolName = useCallback(
    (id: string, fallback: string) => dictionary[`tool.${id}.name`] ?? fallback,
    [dictionary]
  );

  const tToolDesc = useCallback(
    (id: string, fallback: string) => dictionary[`tool.${id}.desc`] ?? fallback,
    [dictionary]
  );

  const tCategory = useCallback(
    (categoryId: string, fallback: string) =>
      dictionary[`category.${categoryId}`] ?? fallback,
    [dictionary]
  );

  const tLabel = useCallback(
    (label: string) => dictionary[`label.${label}`] ?? label,
    [dictionary]
  );

  const value = useMemo(
    () => ({
      locale,
      setLocale: (next: Locale) => update({ locale: next }),
      t,
      tToolName,
      tToolDesc,
      tCategory,
      tLabel,
    }),
    [locale, t, tToolName, tToolDesc, tCategory, tLabel, update]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
