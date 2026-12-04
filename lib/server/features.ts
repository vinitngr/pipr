/**
 * Server-side feature flags.
 *
 * `COMMUNITY=off` hides the Community UI (nav, sign-in, publish) and makes the
 * community + auth API routes return 404. None of the community code is
 * removed — flip the flag to `on` (or remove it) and everything comes back.
 */
export const communityEnabled = process.env.COMMUNITY !== "off";
