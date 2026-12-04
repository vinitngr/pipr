"use client";

import { useEffect, useState } from "react";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";

export interface SessionUser {
  id: string;
  login: string;
  name: string;
  avatar: string;
}

type State = SessionUser | null | undefined;
// undefined = not fetched yet, null = signed out / not configured.

let cache: State = undefined;
const listeners = new Set<(state: State) => void>();

function setCache(state: State) {
  cache = state;
  listeners.forEach((listener) => listener(state));
}

/** Fetch (or refetch) the session from the server. */
export function refreshSession(): Promise<void> {
  return fetch("/api/auth/session")
    .then((res) => res.json())
    .then((data: { user: SessionUser | null }) => setCache(data.user ?? null))
    .catch(() => setCache(null));
}

export function useSession() {
  const communityEnabled = useCommunityEnabled();
  const [state, setState] = useState<State>(cache);

  useEffect(() => {
    if (!communityEnabled) return;
    listeners.add(setState);
    if (cache === undefined) void refreshSession();
    return () => {
      listeners.delete(setState);
    };
  }, [communityEnabled]);

  return {
    user: communityEnabled ? state ?? null : null,
    ready: !communityEnabled || state !== undefined,
    refresh: communityEnabled ? refreshSession : () => Promise.resolve(),
    signOut: async () => {
      if (!communityEnabled) return;
      await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
      await refreshSession();
    },
  };
}
