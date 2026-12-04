"use client";

import type { ParamDef, ParamValue } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

const MONO_KEYS = new Set([
  "json",
  "keys",
  "html",
  "filename",
  "template",
  "pattern",
  "prefix",
  "suffix",
  "separator",
  "format",
]);

/** Micro label like `VARS · KEYS` for node-level params in workflow runners. */
export function NodeParamLabel({ text }: { text: string }) {
  return (
    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {text}
    </span>
  );
}

export function ParamField({
  param,
  value,
  onChange,
  disabled,
  idPrefix = "param",
  metaLabel,
}: {
  param: ParamDef;
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
  disabled?: boolean;
  idPrefix?: string;
  /** Render a mono micro-label (e.g. "HTML · FILENAME") instead of the friendly label. */
  metaLabel?: string;
}) {
  const { t, tLabel } = useI18n();
  const id = `${idPrefix}-${param.key}`;
  const mono = MONO_KEYS.has(param.key) || param.type === "textarea" || param.type === "number";

  if (param.type === "checkbox") {
    return (
      <div className={cn("space-y-1.5", metaLabel ? "sm:col-span-full" : undefined)}>
        {metaLabel ? <NodeParamLabel text={metaLabel} /> : null}
        <div className="flex h-10 items-center justify-between gap-3 rounded-md border border-input bg-background/40 px-3 dark:bg-input/10">
          <Label htmlFor={id} className="cursor-pointer text-[13px] font-normal">
            {tLabel(param.label)}
          </Label>
          <Switch
            id={id}
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(checked)}
            disabled={disabled}
            size="sm"
          />
        </div>
        {param.help && !metaLabel ? (
          <p className="text-[11px] leading-4 text-muted-foreground">{param.help}</p>
        ) : null}
      </div>
    );
  }

  if (param.type === "slider") {
    const min = param.min ?? 0;
    const max = param.max ?? 100;
    return (
      <div className="col-span-full space-y-2">
        {metaLabel ? <NodeParamLabel text={metaLabel} /> : null}
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={id} className={cn(metaLabel && "sr-only", "text-[13px] font-medium")}>
            {tLabel(param.label)}
          </Label>
          <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-xs text-foreground">
            {String(value ?? min)}
          </span>
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={param.step ?? 1}
          value={Number(value ?? min)}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
        />
        {param.help && !metaLabel ? (
          <p className="text-[11px] leading-4 text-muted-foreground">{param.help}</p>
        ) : null}
      </div>
    );
  }

  let control: React.ReactNode;
  let fullWidth = false;

  if (param.type === "select") {
    control = (
      <Select
        value={String(value ?? "")}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="h-10 w-full rounded-md bg-background dark:bg-input/20">
          <SelectValue placeholder={t("runner.choose")} />
        </SelectTrigger>
        <SelectContent>
          {(param.options ?? []).map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  } else if (param.type === "textarea") {
    fullWidth = true;
    control = (
      <Textarea
        id={id}
        rows={param.rows ?? 6}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-32 rounded-md font-mono text-[13px] leading-6"
      />
    );
  } else if (param.type === "number") {
    control = (
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step={param.step ?? "any"}
        min={param.min}
        max={param.max}
        value={String(value ?? "")}
        onChange={(event) =>
          onChange(event.target.value === "" ? "" : Number(event.target.value))
        }
        disabled={disabled}
        className="h-10 rounded-md font-mono text-sm"
      />
    );
  } else if (param.type === "color") {
    control = (
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={String(value || "#000000")}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
        />
        <Input
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className="h-10 rounded-md font-mono text-xs uppercase"
        />
      </div>
    );
  } else {
    control = (
      <Input
        id={id}
        type={param.type === "password" ? "password" : "text"}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        autoComplete="off"
        className={cn("h-10 rounded-md text-sm", mono && "font-mono")}
      />
    );
  }

  return (
    <div className={cn("space-y-1.5", fullWidth && "sm:col-span-full")}>
      {metaLabel ? (
        <NodeParamLabel text={metaLabel} />
      ) : param.label ? (
        <Label htmlFor={id} className="text-[13px] font-medium">
          {tLabel(param.label)}
        </Label>
      ) : null}
      {control}
      {param.help && !metaLabel ? (
        <p className="text-[11px] leading-4 text-muted-foreground">{param.help}</p>
      ) : null}
    </div>
  );
}
