import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/server/db";
import { authConfigured, serializeSession, SESSION_COOKIE, STATE_COOKIE } from "@/lib/server/session";
import { users } from "@/lib/server/schema";

function fail(origin: string, code: string) {
  return NextResponse.redirect(`${origin}/community?authError=${code}`);
}

/** OAuth callback: exchange the code, upsert the user, set the session. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!authConfigured()) return fail(origin, "not_configured");

  const code = request.nextUrl.searchParams.get("code");
  const stateParam = request.nextUrl.searchParams.get("state");

  let stored: { state?: string; next?: string } = {};
  try {
    stored = JSON.parse(request.cookies.get(STATE_COOKIE)?.value ?? "{}");
  } catch {
    stored = {};
  }
  const next =
    stored.next && stored.next.startsWith("/") && !stored.next.startsWith("//")
      ? stored.next
      : "/community";

  if (!code || !stateParam || !stored.state || stateParam !== stored.state) {
    return fail(origin, "state");
  }

  // Exchange the one-time code for an access token.
  let token: string | undefined;
  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as { access_token?: string };
    token = data.access_token;
  } catch {
    return fail(origin, "github");
  }
  if (!token) return fail(origin, "github");

  // Fetch the GitHub profile (read:user scope — nothing else is requested).
  let profile: { id?: number; login?: string; name?: string | null; avatar_url?: string };
  try {
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Pipr",
      },
      signal: AbortSignal.timeout(15_000),
    });
    profile = (await res.json()) as typeof profile;
  } catch {
    return fail(origin, "github");
  }
  if (!profile.id || !profile.login) return fail(origin, "github");

  const db = getDb();
  if (!db) return fail(origin, "not_configured");

  const user = {
    id: String(profile.id),
    login: profile.login,
    name: profile.name ?? null,
    avatarUrl: profile.avatar_url ?? null,
  };
  await db
    .insert(users)
    .values(user)
    .onConflictDoUpdate({
      target: users.id,
      set: { login: user.login, name: user.name, avatarUrl: user.avatarUrl },
    });

  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.set(
    SESSION_COOKIE,
    await serializeSession({
      id: user.id,
      login: user.login,
      name: user.name ?? "",
      avatar: user.avatarUrl ?? "",
    }),
    { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 }
  );
  response.cookies.delete(STATE_COOKIE);
  return response;
}
