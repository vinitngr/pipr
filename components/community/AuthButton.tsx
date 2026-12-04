"use client";

import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/hooks/useSession";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";
import { cn } from "@/lib/utils";

/**
 * Sign-in entry point. When signed in, shows the GitHub avatar linking to
 * the profile page. `expand` stretches it to share the row (sidebar).
 */
export function AuthButton({
  expand = false,
  className,
}: {
  expand?: boolean;
  className?: string;
}) {
  const { user, ready } = useSession();
  const communityEnabled = useCommunityEnabled();

  if (!communityEnabled) return null;

  if (!ready) {
    return <div className={cn("h-8 shrink-0", expand && "flex-1", className)} />;
  }

  if (!user) {
    return (
      <Link
        href="/api/auth/github?next=/community"
        className={cn(expand && "min-w-0 flex-1", className)}
        aria-label="Sign in with GitHub"
      >
        <Button
          variant="outline"
          size="sm"
          className={cn("justify-center gap-1.5", expand && "w-full")}
        >
          <LogIn className="size-3.5" />
          <span className="hidden text-xs lg:inline">Sign in</span>
        </Button>
      </Link>
    );
  }

  return (
    <Link
      href="/profile"
      aria-label="Your profile"
      title={`${user.login} — profile`}
      className={cn(
        "shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring",
        expand && "flex min-w-0 flex-1 items-center justify-center",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={user.avatar || "/file.svg"}
        alt={user.login}
        referrerPolicy="no-referrer"
        className="size-7 rounded-full border border-border object-cover"
      />
    </Link>
  );
}
