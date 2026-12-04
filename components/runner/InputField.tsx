"use client";

import { useState } from "react";
import type { PortDef, Value } from "@/lib/types";
import { baseType, isBinaryPort, isListPort } from "@/lib/utils/ports";
import { listFromValue } from "@/lib/engine/values";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { FileInput } from "./FileInput";

/**
 * Input control for a workflow input port.
 * Single-line values render as plain inputs; only genuinely long values
 * (JSON objects, lists) use a textarea.
 */
export function InputField({
  port,
  value,
  onChange,
  disabled,
}: {
  port: PortDef;
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  const { t, tLabel } = useI18n();
  const base = baseType(port.type);
  const list = isListPort(port.type);
  const binary = isBinaryPort(port.type);
  const multiline = base === "json" || list || port.multiline === true;
  const [draft, setDraft] = useState<string | null>(null);
  const fullWidth = multiline || binary;
  const mono = base === "number" || base === "json" || list;

  let control: React.ReactNode;
  if (binary) {
    control = (
      <FileInput port={port} value={value} onChange={onChange} disabled={disabled} />
    );
  } else if (base === "boolean") {
    control = (
      <Switch
        checked={value === true}
        onCheckedChange={(checked) => onChange(checked)}
        disabled={disabled}
      />
    );
  } else if (base === "number" && !list) {
    control = (
      <Input
        type="number"
        step="any"
        inputMode="decimal"
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(event) =>
          onChange(
            event.target.value === "" ? "" : Number(event.target.value)
          )
        }
        disabled={disabled}
        className={cn("h-10 rounded-md", mono && "font-mono")}
      />
    );
  } else if (multiline) {
    // While typing, the textarea shows exactly what the user typed — list
    // parsing (one value per line) happens on change but the raw text with
    // its newlines stays visible until blur. Without the draft, a trailing
    // Enter would vanish instantly and new lines would look impossible.
    const joined = Array.isArray(value)
      ? value.map((item) => String(item)).join("\n")
      : value === undefined || value === null
        ? ""
        : String(value);
    const raw = draft ?? joined;
    control = (
      <Textarea
        rows={base === "json" ? 5 : 2}
        value={raw}
        onChange={(event) => {
          setDraft(event.target.value);
          // List inputs become real arrays — "one value per line". Otherwise
          // downstream Count/Pick style tools see one long string.
          onChange(list ? listFromValue(event.target.value) : event.target.value)
        }}
        onBlur={() => setDraft(null)}
        disabled={disabled}
        placeholder={
          list
            ? t("runner.oneValuePerLine")
            : base === "json"
              ? '{ "key": "value" }'
              : undefined
        }
        className={cn(
          "rounded-md font-mono text-[13px] leading-6",
          port.multiline === true ? "min-h-40" : "min-h-16"
        )}
      />
    );
  } else {
    control = (
      <Input
        type={port.mask ? "password" : "text"}
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        autoComplete="off"
        className="h-10 rounded-md text-sm"
      />
    );
  }

  return (
    <div className={cn("space-y-1.5", fullWidth && "sm:col-span-full")}>
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-[13px] font-medium">{tLabel(port.label)}</Label>
        {port.optional ? (
          <span className="text-[11px] text-muted-foreground/70">
            {t("common.optional")}
          </span>
        ) : null}
      </div>
      {control}
      {port.help ? (
        <p className="text-[11px] leading-4 text-muted-foreground">{port.help}</p>
      ) : null}
    </div>
  );
}
