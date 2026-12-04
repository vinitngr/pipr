"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Client mirror of the server's `COMMUNITY` flag. The value is resolved once
 * in the server layout and passed down, so the UI and the API always agree.
 */
const CommunityEnabledContext = createContext(true);

export function CommunityProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <CommunityEnabledContext.Provider value={enabled}>
      {children}
    </CommunityEnabledContext.Provider>
  );
}

export function useCommunityEnabled(): boolean {
  return useContext(CommunityEnabledContext);
}
