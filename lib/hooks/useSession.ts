"use client";

import { useEffect, useState } from "react";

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
  const [state, setState] = useState<State>(cache);

  useEffect(() => {
    listeners.add(setState);
    if (cache === undefined) void refreshSession();
    return () => {
      listeners.delete(setState);
    };
  }, []);

  return {
    user: state ?? null,
    ready: state !== undefined,
    refresh: refreshSession,
    signOut: async () => {
      await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
      await refreshSession();
    },
  };
}
