/**
 * Local-only secret storage for API keys and passwords.
 *
 * Secrets are kept in the browser's localStorage under a single key and are
 * NEVER written into workflow JSON, exports or run history. On the server (or
 * in tests without a DOM) an in-memory fallback keeps reads/writes safe.
 */

export const SECRETS_KEY = "pipr.secrets.v1";

export type SecretsMap = Record<string, string>;

const memory = new Map<string, string>();

interface SecretStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function storage(): SecretStorage {
  if (typeof localStorage !== "undefined") return localStorage;
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
}

export function readSecrets(): SecretsMap {
  try {
    const raw = storage().getItem(SECRETS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: SecretsMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "string") out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeSecrets(secrets: SecretsMap): void {
  try {
    storage().setItem(SECRETS_KEY, JSON.stringify(secrets));
  } catch {
    // storage disabled / full — the caller keeps its in-memory copy
  }
}

export function getSecret(name: string): string | undefined {
  const value = readSecrets()[name];
  return value ? value : undefined;
}

export function setSecret(name: string, value: string): SecretsMap {
  const next = { ...readSecrets(), [name]: value };
  writeSecrets(next);
  return next;
}

export function removeSecret(name: string): SecretsMap {
  const next = { ...readSecrets() };
  delete next[name];
  writeSecrets(next);
  return next;
}

export function clearSecrets(): void {
  writeSecrets({});
}
