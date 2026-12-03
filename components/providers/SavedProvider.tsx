"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useSaved } from "@/lib/hooks/useSaved";

type SavedContextValue = ReturnType<typeof useSaved>;

const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const value = useSaved();
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSavedContext(): SavedContextValue {
  const value = useContext(SavedContext);
  if (!value) throw new Error("useSavedContext must be used inside SavedProvider");
  return value;
}
