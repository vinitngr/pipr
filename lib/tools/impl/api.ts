import type { ParamValue, Value } from "@/lib/types";
import { renderTemplate } from "@/lib/utils/template";
import type { ToolContext } from "../types";

const NO_BODY_METHODS = new Set(["GET", "HEAD"]);

/** Parse "Name: value" lines into a header record. */
export function parseHeaders(raw: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) {
      throw new Error(`Invalid header line “${trimmed}” — use Name: value`);
    }
    const name = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (name) headers[name] = value;
  }
  return headers;
}

function excerpt(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "(empty response)";
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function parseJson(text: string): Value {
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as Value;
  } catch {
    return null;
  }
}

export async function apiRequest(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  context: ToolContext = {}
): Promise<Record<string, Value>> {
  const urlTemplate = String(params.url ?? "").trim();
  if (!urlTemplate) throw new Error("Set the API URL in the inspector");

  const method = String(params.method ?? "GET").toUpperCase();
  const timeoutMs = Math.max(1, Number(params.timeoutMs) || 20000);

  const url = renderTemplate(urlTemplate, inputs);
  const headerSource = renderTemplate(String(params.headers ?? ""), inputs);
  const headers = parseHeaders(headerSource);

  const bodySource = String(params.body ?? "");
  const body =
    NO_BODY_METHODS.has(method) ? "" : renderTemplate(bodySource, inputs).trim();

  if (body && !Object.keys(headers).some((key) => key.toLowerCase() === "content-type")) {
    const isJson =
      (body.startsWith("{") && body.endsWith("}")) ||
      (body.startsWith("[") && body.endsWith("]"));
    headers["Content-Type"] = isJson ? "application/json" : "text/plain";
  }

  const useRelay = params.relay === true;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  context.signal?.addEventListener("abort", onAbort);

  let response: Response;
  let raw: string;
  try {
    if (useRelay) {
      const relayResponse = await fetch("/api/relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          method,
          headers,
          body,
          timeoutMs,
        }),
        signal: controller.signal,
      });
      const relayPayload = (await relayResponse.json()) as {
        ok?: boolean;
        status?: number;
        statusText?: string;
        text?: string;
        error?: string;
      };
      if (!relayResponse.ok || relayPayload.error) {
        throw new Error(relayPayload.error ?? `Relay failed (HTTP ${relayResponse.status})`);
      }
      raw = String(relayPayload.text ?? "");
      response = {
        ok: Boolean(relayPayload.ok),
        status: Number(relayPayload.status) || 0,
        statusText: String(relayPayload.statusText ?? ""),
        text: async () => raw,
      } as Response;
    } else {
      response = await fetch(url, {
        method,
        headers,
        body: body || undefined,
        signal: controller.signal,
      });
      raw = await response.text();
    }
  } catch (error) {
    if (timedOut) {
      throw new Error(`Request timed out after ${timeoutMs} ms`);
    }
    if (context.signal?.aborted) throw new Error("Run cancelled");
    if (error instanceof TypeError) {
      throw new Error(
        `Could not reach ${urlTemplate}. If this API is on another origin it must allow browser requests (CORS)${useRelay ? "" : " — toggle “Send via local relay” in the API node to bypass it"}.`
      );
    }
    throw error instanceof Error ? error : new Error(String(error));
  } finally {
    clearTimeout(timer);
    context.signal?.removeEventListener("abort", onAbort);
  }

  if (!response.ok) {
    throw new Error(
      `Request failed (HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}) — ${excerpt(raw)}`
    );
  }

  return {
    json: parseJson(raw),
    text: raw,
    status: response.status,
  };
}
