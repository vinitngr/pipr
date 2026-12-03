import type { PortDef } from "@/lib/types";
import { portTypeLabel } from "@/lib/utils/ports";
import { portDot, portStyle } from "@/lib/theme/port-colors";
import { cn } from "@/lib/utils";

export function PortPill({
  type,
  label,
  className,
}: {
  type: string;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium leading-4",
        portStyle(type),
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", portDot(type))} />
      {label ? <span className="text-foreground/80">{label}</span> : null}
      <span className="text-foreground/70">{portTypeLabel(type)}</span>
    </span>
  );
}

export function PortList({
  ports,
  empty = "—",
  className,
}: {
  ports: { key: string; label: string; type: string }[];
  empty?: React.ReactNode;
  className?: string;
}) {
  if (!ports.length) {
    return <span className="text-xs text-muted-foreground">{empty}</span>;
  }
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {ports.map((port) => (
        <PortPill key={port.key} type={port.type} label={port.label} />
      ))}
    </div>
  );
}

export function portPillFor(def: PortDef): React.ReactNode {
  return <PortPill key={def.key} type={def.type} label={def.label} />;
}
