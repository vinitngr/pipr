"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearSecrets,
  readSecrets,
  removeSecret,
  SECRETS_KEY,
  setSecret,
  type SecretsMap,
} from "@/lib/secrets";

interface SecretsContextValue {
  secrets: SecretsMap;
  ready: boolean;
  has: (name: string) => boolean;
  get: (name: string) => string | undefined;
  set: (name: string, value: string) => void;
  remove: (name: string) => void;
  clear: () => void;
}

const SecretsContext = createContext<SecretsContextValue | null>(null);

export function SecretProvider({ children }: { children: React.ReactNode }) {
  const [secrets, setSecrets] = useState<SecretsMap>({});
  const [ready, setReady] = useState(false);

  const reload = useCallback(() => setSecrets(readSecrets()), []);

  useEffect(() => {
    reload();
    setReady(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === SECRETS_KEY) reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [reload]);

  const value = useMemo<SecretsContextValue>(
    () => ({
      secrets,
      ready,
      has: (name) => Boolean(secrets[name]),
      get: (name) => (secrets[name] ? secrets[name] : undefined),
      set: (name, next) => {
        setSecrets(setSecret(name, next));
        setReady(true);
      },
      remove: (name) => setSecrets(removeSecret(name)),
      clear: () => {
        clearSecrets();
        setSecrets({});
      },
    }),
    [secrets, ready]
  );

  return (
    <SecretsContext.Provider value={value}>{children}</SecretsContext.Provider>
  );
}

export function useSecrets(): SecretsContextValue {
  const context = useContext(SecretsContext);
  if (!context) {
    throw new Error("useSecrets must be used inside SecretProvider");
  }
  return context;
}
