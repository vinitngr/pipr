import { NextResponse, type NextRequest } from "next/server";

/**
 * Generic HTTP relay. The browser hits this endpoint and the request is
 * forwarded server-side — bypasses CORS because the outbound call no longer
 * comes from a browser. Anything sent through here stays on the local Pipr
 * server; nothing is forwarded to a third party.
 *
 * Body shape:
 *   { url, method?, headers?, body?, timeoutMs? }
 *
 * Response shape:
 *   { ok, status, statusText, text }
 *
 * Errors:
 *   { error }  with HTTP status reflecting what went wrong.
 */

interface RelayRequest {
  url?: unknown;
  method?: unknown;
  headers?: unknown;
  body?: unknown;
  timeoutMs?: unknown;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asObject(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (typeof val === "string") out[key] = val;
    else if (typeof val === "number" || typeof val === "boolean") out[key] = String(val);
  }
  return out;
}

function asNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!raw || typeof raw !== "object") {
    return NextResponse.json({ error: "Expected an object body" }, { status: 400 });
  }
  const body = raw as RelayRequest;
  const url = asString(body.url);
  if (!url) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  const method = (asString(body.method) ?? "GET").toUpperCase();
  const headers = asObject(body.headers);
  const payload = asString(body.body) ?? "";
  const timeoutMs = Math.min(60_000, asNumber(body.timeoutMs, 30_000));

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: `Invalid url: ${url}` }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json(
      { error: `Refusing to relay ${parsed.protocol} urls` },
      { status: 400 }
    );
  }

  let response: Response;
  try {
    response = await fetch(parsed.toString(), {
      method,
      headers,
      body: payload || undefined,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Relay failed: ${error.message}`
            : "Relay failed",
      },
      { status: 502 }
    );
  }

  const text = await response.text();
  return NextResponse.json(
    {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      text,
    },
    { status: 200 }
  );
}
