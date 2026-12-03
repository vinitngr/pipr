import { cookies } from "next/headers";

const SESSION_COOKIE = "pipr_session";
const STATE_COOKIE = "pipr_oauth_state";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface SessionUser {
  id: string;
  login: string;
  name: string;
  avatar: string;
}

export function authConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SECRET &&
      process.env.GITHUB_CLIENT_ID &&
      process.env.GITHUB_CLIENT_SECRET
  );
}

// ── Edge-safe crypto ─────────────────────────────────────────────────
// Web Crypto only (no node:crypto) so the session also works on the Edge
// runtime: crypto.subtle HMAC + Web-standard base64url + constant-time compare.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function b64urlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function serializeSession(user: SessionUser): Promise<string> {
  const payload = b64urlEncode(
    encoder.encode(JSON.stringify({ ...user, iat: Date.now() }))
  );
  return `${payload}.${b64urlEncode(
    await hmac(process.env.AUTH_SECRET ?? "", payload)
  )}`;
}

export async function parseSession(
  token: string | undefined | null
): Promise<SessionUser | null> {
  if (!token || !process.env.AUTH_SECRET) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const mac = b64urlDecode(token.slice(dot + 1));
  const expected = await hmac(process.env.AUTH_SECRET, payload);
  if (!constantTimeEqual(mac, expected)) return null;
  try {
    const raw = JSON.parse(
      decoder.decode(b64urlDecode(payload))
    ) as SessionUser & { iat?: number };
    if (!raw.id || !raw.login) return null;
    if (raw.iat && Date.now() - raw.iat > SESSION_MAX_AGE * 1000) return null;
    return {
      id: raw.id,
      login: raw.login,
      name: raw.name ?? "",
      avatar: raw.avatar ?? "",
    };
  } catch {
    return null;
  }
}

/** Read the signed session cookie (Route Handlers / Server Components). */
export async function getSessionUser(): Promise<SessionUser | null> {
  return parseSession((await cookies()).get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(maxAge: number = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export { SESSION_COOKIE, STATE_COOKIE };
