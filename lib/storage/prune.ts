import type { RunRecord } from "@/lib/types";

/** Pure helper used by the local driver and unit tests. */
export function pruneRuns(runs: RunRecord[], max: number): RunRecord[] {
  return [...runs].sort((a, b) => b.at - a.at).slice(0, max);
}

export function overflowRunIds(runs: RunRecord[], max: number): string[] {
  return [...runs]
    .sort((a, b) => b.at - a.at)
    .slice(max)
    .map((run) => run.id);
}
