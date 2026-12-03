"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";

const VARIANTS = {
  default:
    "bg-primary text-primary-foreground hover:bg-primary/80",
  outline:
    "border border-border bg-background hover:bg-muted hover:text-foreground",
  ghost:
    "bg-transparent text-foreground hover:bg-accent/60",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-secondary/80",
} as const;

const SIZES = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-sm",
  lg: "h-10 px-4 text-sm",
  icon: "size-9",
  "icon-sm": "size-8",
} as const;

type Variant = keyof typeof VARIANTS;
type Size = keyof typeof SIZES;

interface Props {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
  target?: string;
  rel?: string;
}

export function LinkButton({
  href,
  variant = "default",
  size = "md",
  className,
  children,
  target,
  rel,
}: Props) {
  return (
    <Link
      href={href}
      target={target}
      rel={rel}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
    >
      {children}
    </Link>
  );
}
