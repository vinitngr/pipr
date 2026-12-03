import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, parseHeaders } from "@/lib/tools/impl/api";
import { runImpl } from "../helpers/impl";

const run = runImpl;

function response(
  status: number,
  body: string,
  statusText = ""
): {
  ok: boolean;
  status: number;
  statusText: string;
  text: () => Promise<string>;
} {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: async () => body,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("tools/api.request", () => {
  it("interpolates the URL and returns JSON, text and status", async () => {
    const payload = JSON.stringify({ usage: { total_tokens: 7 } });
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      response(200, payload, "OK")
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await run(
      apiRequest,
      { a: "42" },
      { method: "GET", url: "https://api.example.com/items/{a}" }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/items/42");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "GET" });
    expect(result.json).toEqual({ usage: { total_tokens: 7 } });
    expect(result.text).toBe(payload);
    expect(result.status).toBe(200);
  });

  it("sends a JSON body with interpolated headers and a content type", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      response(201, JSON.stringify({ id: 1 }))
    );
    vi.stubGlobal("fetch", fetchMock);

    await run(
      apiRequest,
      { a: "secret-token", b: "trace-1", c: "Acme" },
      {
        method: "POST",
        url: "https://api.example.com/items",
        headers: "Authorization: Bearer {a}\nX-Trace: {b}",
        body: '{"name":"{c}"}',
      }
    );

    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer secret-token",
      "X-Trace": "trace-1",
      "Content-Type": "application/json",
    });
    expect(init.body).toBe('{"name":"Acme"}');
  });

  it("does not send a body for GET requests", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      response(200, "ok")
    );
    vi.stubGlobal("fetch", fetchMock);

    await run(
      apiRequest,
      {},
      { method: "GET", url: "https://api.example.com/ping", body: "ignored" }
    );

    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
  });

  it("returns raw text and null JSON when the response is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, _init: RequestInit) =>
        response(200, "plain words")
      )
    );

    const result = await run(
      apiRequest,
      {},
      { method: "GET", url: "https://api.example.com/text" }
    );

    expect(result.text).toBe("plain words");
    expect(result.json).toBeNull();
  });

  it("explains non-2xx responses with the status and body excerpt", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, _init: RequestInit) =>
        response(401, JSON.stringify({ error: "bad key" }), "Unauthorized")
      )
    );

    await expect(
      run(apiRequest, {}, { method: "GET", url: "https://api.example.com/private" })
    ).rejects.toThrow(/HTTP 401 Unauthorized.*bad key/);
  });

  it("rejects malformed header lines before making a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      run(
        apiRequest,
        {},
        { url: "https://api.example.com", headers: "not-a-header" }
      )
    ).rejects.toThrow(/Invalid header line/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a URL", async () => {
    await expect(run(apiRequest, {}, {})).rejects.toThrow(/Set the API URL/);
  });

  it("points at CORS when the request cannot reach the API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );

    await expect(
      run(apiRequest, {}, { url: "https://api.example.com" })
    ).rejects.toThrow(/CORS/);
  });

  it("times out long requests with a friendly message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new Error("aborted"))
            );
          })
      )
    );

    await expect(
      run(apiRequest, {}, { url: "https://api.example.com/slow", timeoutMs: 5 })
    ).rejects.toThrow(/timed out after 5 ms/);
  });

  it("routes through /api/relay when relay=true", async () => {
    const relayPayload = {
      ok: true,
      status: 200,
      statusText: "OK",
      text: JSON.stringify({ relayed: true }),
    };
    const fetchMock = vi.fn(
      async (url: string, init: RequestInit) => {
        expect(url).toBe("/api/relay");
        const body = JSON.parse(String(init.body));
        expect(body.url).toBe("https://api.example.com/things");
        expect(body.method).toBe("GET");
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => relayPayload,
        } as unknown as Response;
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await run(
      apiRequest,
      {},
      { url: "https://api.example.com/things", relay: true }
    );
    expect(result.json).toEqual({ relayed: true });
    expect(result.status).toBe(200);
  });

  it("surfaces relay errors with a clear message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 502,
        statusText: "Bad",
        json: async () => ({ error: "Relay failed: upstream timeout" }),
      })) as unknown as typeof fetch
    );

    await expect(
      run(
        apiRequest,
        {},
        { url: "https://api.example.com/things", relay: true }
      )
    ).rejects.toThrow(/Relay failed: upstream timeout/);
  });

  it("mentions the relay toggle in the CORS error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );

    await expect(
      run(apiRequest, {}, { url: "https://blocked.example.com" })
    ).rejects.toThrow(/toggle .*Send via local relay/);
  });
});

describe("api.parseHeaders", () => {
  it("ignores blank lines and comments", () => {
    expect(parseHeaders("\n# comment\nA: 1\n\nB: two\n")).toEqual({
      A: "1",
      B: "two",
    });
  });

  it("keeps colons inside values", () => {
    expect(parseHeaders("X-Time: 12:30:00")).toEqual({ "X-Time": "12:30:00" });
  });
});
