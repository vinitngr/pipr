import type { StorageDriver } from "../types";

function unavailable(): never {
  throw new Error(
    "Remote storage is not configured in this build. Set NEXT_PUBLIC_PIPR_STORAGE=local, or implement /api/storage endpoints and this driver."
  );
}

async function noop(): Promise<never> {
  return unavailable();
}

/**
 * Compiling HTTP stub. Every method has the same signature as the local
 * driver, so swapping in a real implementation never touches UI code.
 */
export const remoteStorageDriver: StorageDriver = {
  workflows: {
    list: noop,
    get: noop,
    put: noop,
    delete: noop,
    clear: noop,
  },
  files: {
    list: noop,
    get: noop,
    put: noop,
    delete: noop,
    clear: noop,
  },
  runs: {
    list: noop,
    get: noop,
    add: noop,
    delete: noop,
    clear: noop,
  },
  saved: {
    list: noop,
    add: noop,
    delete: noop,
    clear: noop,
  },
  kv: {
    get: noop,
    set: noop,
    delete: noop,
  },
};
