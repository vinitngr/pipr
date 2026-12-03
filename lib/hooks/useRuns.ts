"use client";

import { useCallback, useEffect, useState } from "react";
import type { RunRecord } from "@/lib/types";
import { config } from "@/lib/config";
import { getStorage } from "@/lib/storage";

export function useRuns(limit?: number) {
  const [runs, setRuns] = useState<RunRecord[] | undefined>();

  const refresh = useCallback(async () => {
    setRuns(await getStorage().runs.list(limit));
  }, [limit]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (run: RunRecord) => {
      // "Keep history" preference — when off, runs are never recorded.
      try {
        const raw = localStorage.getItem(config.preferencesKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { keepHistory?: boolean };
          if (parsed.keepHistory === false) return;
        }
      } catch {
        // Corrupt preferences fall back to recording (default is on).
      }
      await getStorage().runs.add(run);
      await refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    async (id: string) => {
      await getStorage().runs.delete(id);
      await refresh();
    },
    [refresh]
  );

  const clear = useCallback(async () => {
    await getStorage().runs.clear();
    await refresh();
  }, [refresh]);

  return {
    runs: runs ?? [],
    ready: runs !== undefined,
    refresh,
    add,
    remove,
    clear,
  };
}
