"use client";

import { useCallback, useEffect, useState } from "react";
import type { StoredWorkflow } from "@/lib/types";
import { getStorage } from "@/lib/storage";
import { registerUserWorkflows } from "@/lib/tools/registry";

export function useWorkflows() {
  const [workflows, setWorkflows] = useState<StoredWorkflow[] | undefined>();

  const refresh = useCallback(async () => {
    const list = await getStorage().workflows.list();
    setWorkflows(list);
    registerUserWorkflows(list);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = useCallback(
    async (workflow: StoredWorkflow) => {
      await getStorage().workflows.put(workflow);
      await refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    async (id: string) => {
      await getStorage().workflows.delete(id);
      await refresh();
    },
    [refresh]
  );

  const clear = useCallback(async () => {
    await getStorage().workflows.clear();
    await refresh();
  }, [refresh]);

  return {
    workflows: workflows ?? [],
    ready: workflows !== undefined,
    refresh,
    save,
    remove,
    clear,
  };
}
