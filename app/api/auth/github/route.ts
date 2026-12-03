import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, STATE_COOKIE } from "@/lib/server/session";

/** Kick off the GitHub OAuth flow. Sign-in is only ever needed to publish. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!authConfigured()) {
    return NextResponse.redirect(`${origin}/community?authError=not_configured`);
  }

  // Web Crypto — Edge-runtime safe.
  const state = Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
  const next = request.nextUrl.searchParams.get("next");
  // Only same-origin relative paths may be used as the post-signin target.
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/community";

  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID as string);
  authorize.searchParams.set(
    "redirect_uri",
    `${origin}/api/auth/github/callback`
  );
  authorize.searchParams.set("scope", "read:user");
  authorize.searchParams.set("state", state);

  const response = NextResponse.redirect(authorize.toString());
  response.cookies.set(STATE_COOKIE, JSON.stringify({ state, next: safeNext }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}
