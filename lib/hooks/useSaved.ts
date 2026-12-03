"use client";

import { useCallback, useEffect, useState } from "react";
import type { SavedItem, SavedKind } from "@/lib/types";
import { getStorage } from "@/lib/storage";
import { uid } from "@/lib/utils/id";

export function useSaved() {
  const [items, setItems] = useState<SavedItem[] | undefined>();

  const refresh = useCallback(async () => {
    setItems(await getStorage().saved.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const isSaved = useCallback(
    (kind: SavedKind, refId: string) =>
      (items ?? []).some((item) => item.kind === kind && item.refId === refId),
    [items]
  );

  const toggle = useCallback(
    async (kind: SavedKind, refId: string) => {
      const existing = (items ?? []).find(
        (item) => item.kind === kind && item.refId === refId
      );
      if (existing) {
        await getStorage().saved.delete(existing.id);
      } else {
        await getStorage().saved.add({
          id: uid(12),
          kind,
          refId,
          createdAt: Date.now(),
        });
      }
      await refresh();
    },
    [items, refresh]
  );

  const clear = useCallback(async () => {
    await getStorage().saved.clear();
    await refresh();
  }, [refresh]);

  return {
    items: items ?? [],
    ready: items !== undefined,
    isSaved,
    toggle,
    clear,
    refresh,
  };
}
