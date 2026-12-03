/**
 * Runtime capability flags.
 *
 * Everything is local by default. A hosted deployment only needs to change the
 * NEXT_PUBLIC_PIPR_* variables and implement the matching driver in
 * `lib/storage/remote`, `lib/execution/remote`, `lib/community/remote`.
 */
export type DriverMode = "local" | "remote";

function mode(value: string | undefined, fallback: DriverMode): DriverMode {
  return value === "remote" ? "remote" : fallback;
}

export const config = {
  appName: "Pipr",
  appDescription:
    "A local-first PDF toolkit and workflow studio. Your files never leave your device.",
  storage: mode(process.env.NEXT_PUBLIC_PIPR_STORAGE, "local"),
  execution: mode(process.env.NEXT_PUBLIC_PIPR_EXECUTION, "local"),
  community: mode(process.env.NEXT_PUBLIC_PIPR_COMMUNITY, "local"),
  maxRuns: 300,
  maxVersions: 15,
  dbName: "pipr",
  dbVersion: 1,
  preferencesKey: "pipr.preferences.v2",
} as const;
