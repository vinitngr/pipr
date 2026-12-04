import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { communityEnabled } from "@/lib/server/features";

/**
 * When `COMMUNITY=off`, vanish the whole feature:
 * - community/auth APIs answer 404
 * - community and profile pages redirect home
 *
 * The implementation is untouched underneath, so `COMMUNITY=on` restores it.
 */
export function proxy(request: NextRequest) {
  if (communityEnabled) return NextResponse.next();

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "community_disabled", message: "Community is turned off." },
      { status: 404 }
    );
  }

  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  matcher: [
    "/community/:path*",
    "/profile/:path*",
    "/api/community/:path*",
    "/api/auth/:path*",
  ],
};
