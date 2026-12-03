"use client";

import { useCallback, useEffect, useState } from "react";
import type { StoredFile } from "@/lib/types";
import { getStorage } from "@/lib/storage";
import { fileToStored } from "@/lib/utils/files";

export function useFiles() {
  const [files, setFiles] = useState<StoredFile[] | undefined>();

  const refresh = useCallback(async () => {
    setFiles(await getStorage().files.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (file: StoredFile) => {
      await getStorage().files.put(file);
      await refresh();
    },
    [refresh]
  );

  const upload = useCallback(
    async (file: File, source = "upload") => {
      const stored = await fileToStored(file, source);
      await add(stored);
      return stored;
    },
    [add]
  );

  const remove = useCallback(
    async (id: string) => {
      await getStorage().files.delete(id);
      await refresh();
    },
    [refresh]
  );

  const clear = useCallback(async () => {
    await getStorage().files.clear();
    await refresh();
  }, [refresh]);

  return {
    files: files ?? [],
    ready: files !== undefined,
    refresh,
    add,
    upload,
    remove,
    clear,
  };
}
