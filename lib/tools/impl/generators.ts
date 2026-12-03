import type { ParamValue, Value } from "@/lib/types";
import { randomFrom, uuid } from "@/lib/utils/id";
import { mkPdf } from "@/lib/pdf/document";

export async function password(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  let chars = "";
  if (params.upper) chars += "ABCDEFGHJKLMNPQRSTUVWXYZ";
  if (params.lower) chars += "abcdefghijkmnopqrstuvwxyz";
  if (params.digits) chars += "23456789";
  if (params.symbols) chars += "!@#$%^&*-_=+?";
  if (!chars) chars = "abcdefghijkmnopqrstuvwxyz";
  const length = Math.max(4, Math.min(128, Number(params.length) || 16));
  return { text: randomFrom(chars, length) };
}

export async function uuidTool(): Promise<Record<string, Value>> {
  return { text: uuid() };
}

export async function id(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const sets: Record<string, string> = {
    "A-Z 0-9": "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",
    "0-9": "0123456789",
    hex: "0123456789abcdef",
    "a-z": "abcdefghijklmnopqrstuvwxyz",
  };
  const charset = sets[String(params.charset)] ?? sets["A-Z 0-9"];
  const length = Math.max(1, Number(params.length) || 8);
  return { text: `${String(params.prefix ?? "")}${randomFrom(charset, length)}` };
}

export async function date(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    text: String(params.format ?? "").replace(
      /YYYY|MM|DD|HH|mm|ss/g,
      (token) =>
        ({
          YYYY: String(now.getFullYear()),
          MM: pad(now.getMonth() + 1),
          DD: pad(now.getDate()),
          HH: pad(now.getHours()),
          mm: pad(now.getMinutes()),
          ss: pad(now.getSeconds()),
        })[token] ?? token
    ),
  };
}

export async function randomNumber(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  let min = Math.ceil(Number(params.min));
  let max = Math.floor(Number(params.max));
  if (!Number.isFinite(min)) min = 1;
  if (!Number.isFinite(max)) max = 100;
  if (min > max) [min, max] = [max, min];
  const range = max - min + 1;
  return { number: min + (crypto.getRandomValues(new Uint32Array(1))[0] % range) };
}

