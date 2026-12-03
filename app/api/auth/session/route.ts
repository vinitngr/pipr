import { NextResponse } from "next/server";
import { authConfigured, getSessionUser } from "@/lib/server/session";
import { communityConfigured } from "@/lib/server/db";

/** Current session for the client. `configured: false` hides sign-in UI. */
export async function GET() {
  if (!authConfigured() || !communityConfigured()) {
    return NextResponse.json({ user: null, configured: false });
  }
  const user = await getSessionUser();
  return NextResponse.json({ user, configured: true });
}
