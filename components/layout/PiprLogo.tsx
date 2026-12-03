import { cn } from "@/lib/utils";

export function PiprLogo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="20 40 172 146"
      role="img"
      aria-label="pipr.wtf workflow pipe and node logo"
      className={cn("size-8 shrink-0 text-foreground", className)}
    >
      <path
        d="M54 68 H92 C101.941 68 110 76.0589 110 86 V142 C110 151.941 118.059 160 128 160 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M110 108 L152 72"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />

      <g transform="rotate(-4 44 68)">
        <rect
          x="26"
          y="48"
          width="36"
          height="42"
          rx="6"
          fill="#FFE66D"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <line
          x1="34"
          y1="61"
          x2="54"
          y2="61"
          stroke="#18181B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <line
          x1="34"
          y1="71"
          x2="50"
          y2="71"
          stroke="#18181B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>

      <circle
        cx="110"
        cy="108"
        r="13"
        fill="#FF6B6B"
        stroke="currentColor"
        strokeWidth="4.5"
      />
      <circle cx="110" cy="108" r="4.5" fill="var(--background)" />

      <polygon
        points="148,56 184,72 148,88"
        fill="#4ECDC4"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      <g transform="rotate(3 166 160)">
        <rect
          x="146"
          y="141"
          width="40"
          height="38"
          rx="8"
          fill="#A0E7E5"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <circle cx="160" cy="160" r="3.5" fill="#18181B" />
        <circle cx="172" cy="160" r="3.5" fill="#18181B" />
      </g>
    </svg>
  );
}
