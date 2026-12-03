import type { ParamDef, ParamType, ParamValue } from "@/lib/types";

export function p(
  key: string,
  label: string,
  type: ParamType = "text",
  defaultValue: ParamValue = "",
  extra: Partial<ParamDef> = {}
): ParamDef {
  return { key, label, type, default: defaultValue, ...extra };
}

export function text(
  key: string,
  label: string,
  defaultValue = "",
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "text", defaultValue, extra);
}

export function textarea(
  key: string,
  label: string,
  defaultValue = "",
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "textarea", defaultValue, extra);
}

export function number(
  key: string,
  label: string,
  defaultValue = 0,
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "number", defaultValue, extra);
}

export function checkbox(
  key: string,
  label: string,
  defaultValue = false,
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "checkbox", defaultValue, extra);
}

export function select(
  key: string,
  label: string,
  options: string[],
  defaultValue = options[0],
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "select", defaultValue, { options, ...extra });
}

export function password(
  key: string,
  label: string,
  extra: Partial<ParamDef> = {}
): ParamDef {
  return p(key, label, "password", "", { secret: true, ...extra });
}
