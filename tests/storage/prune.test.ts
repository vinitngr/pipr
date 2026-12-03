import { describe, expect, it } from "vitest";
import { overflowRunIds, pruneRuns } from "@/lib/storage/prune";
import type { RunRecord } from "@/lib/types";

const base = (id: string, at: number): RunRecord => ({
  id,
  at,
  title: id,
  ok: true,
  ms: 0,
  outputs: [],
});

describe("storage/prune", () => {
  it("prunes oldest runs beyond max", () => {
    const runs = [base("a", 1), base("b", 2), base("c", 3)];
    expect(pruneRuns(runs, 2)).toEqual([base("c", 3), base("b", 2)]);
  });

  it("identifies overflow ids", () => {
    const runs = [base("a", 1), base("b", 2), base("c", 3)];
    expect(overflowRunIds(runs, 2)).toEqual(["a"]);
  });
});
