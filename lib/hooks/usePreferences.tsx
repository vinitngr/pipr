"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_PREFERENCES,
  type Preferences,
} from "@/lib/types";
import { preferencesSchema } from "@/lib/types.schema";
import { config } from "@/lib/config";

interface PreferencesContextValue {
  preferences: Preferences;
  ready: boolean;
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(
    DEFAULT_PREFERENCES
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(config.preferencesKey);
      if (raw) {
        const parsed = preferencesSchema.safeParse(JSON.parse(raw));
        if (parsed.success) setPreferences(parsed.data);
      }
    } catch {
      // Corrupt preferences are ignored; defaults win.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(config.preferencesKey, JSON.stringify(preferences));
    document.documentElement.dataset.accent = preferences.accent;
    document.documentElement.lang = preferences.locale;
  }, [preferences, ready]);

  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences((previous) => ({ ...previous, ...patch }));
  }, []);

  const reset = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
  }, []);

  const value = useMemo(
    () => ({ preferences, ready, update, reset }),
    [preferences, ready, update, reset]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const value = useContext(PreferencesContext);
  if (!value) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }
  return value;
}
