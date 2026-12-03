/** Server-only knobs for the community feature, parsed once. */
function num(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const communityLimits = {
  /** Max server-side workflows per account (public + private). */
  maxWorkflowsPerUser: num("COMMUNITY_MAX_WORKFLOWS_PER_USER", 10),
  /** Max serialized workflow JSON in KB — protects the database. */
  maxWorkflowKb: num("COMMUNITY_MAX_WORKFLOW_KB", 256),
  /** Publishes (create + update) per account per 24h. */
  maxPublishPerDay: num("COMMUNITY_MAX_PUBLISH_PER_DAY", 30),
  /** Deletes per account per 24h — churn control. */
  maxDeletePerDay: num("COMMUNITY_MAX_DELETE_PER_DAY", 15),
  /** Deletes within 7 days that trip a permanent block (persistent churn). */
  blockDeletesPerWeek: num("COMMUNITY_BLOCK_DELETES_PER_WEEK", 60),
} as const;

/** Fixed, not env-tunable. */
export const COMMUNITY_CATEGORIES = [
  "pdf",
  "generators",
  "text",
  "files",
  "security",
  "ai",
  "other",
] as const;

export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number];

export const MAX_TAGS = 5;
export const TAG_LENGTH = 24;
/** Cap for the optional markdown docs on a published workflow. */
export const MAX_DOCS_LENGTH = 4000;
