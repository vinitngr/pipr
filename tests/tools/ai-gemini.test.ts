import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/tools/impl/api";
import { runImpl } from "../helpers/impl";
import { getBuiltinWorkflow } from "@/lib/tools/builtins";
import { executeGraph } from "@/lib/engine/execute";

const run = runImpl;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("tools/api.request (bw-ai-gemini support)", () => {
  it("builds the right URL and POSTs a JSON body with header override", async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) => ({
        ok: true,
        status: 200,
        statusText: "OK",
        text: async () =>
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: '{"title":"X","content":"Y"}' }] } },
            ],
          }),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await run(
      apiRequest,
      { a: "sk-test", b: "https://api.example.com" },
      {
        method: "POST",
        url: "{b}/v1/models/{a}",
        headers: "Content-Type: application/json",
        body: '{"hello":"world"}',
      }
    );

    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe("https://api.example.com/v1/models/sk-test");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(init.body).toBe('{"hello":"world"}');
  });
});

describe("builtins/bw-ai-gemini", () => {
  async function runWorkflow(apiKey: string, prompt: string) {
    const workflow = getBuiltinWorkflow("bw-ai-gemini");
    if (!workflow) throw new Error("bw-ai-gemini not registered");
    return executeGraph(workflow, { apiKey, prompt }, {});
  }

  function response(payload: unknown, status = 200) {
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? "OK" : "Bad",
      text: async () => JSON.stringify(payload),
    };
  }

  function stubFetch(impl: (url: string, init: RequestInit) => unknown) {
    const fetchMock = vi.fn(impl);
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);
    return fetchMock;
  }

  /**
   * Wraps a direct-fetch stub in a relay-aware one: when the api.request node
   * forwards through /api/relay, the wrapper translates that POST into the
   * underlying fetch call and shapes the relay JSON response back.
   */
  function relay(
    direct: (url: string, init: RequestInit) => unknown
  ): (url: string, init: RequestInit) => unknown {
    return async (calledUrl: string, init: RequestInit) => {
      if (calledUrl === "/api/relay") {
        const inner = JSON.parse(String(init.body)) as {
          url: string;
          method: string;
          headers: Record<string, string>;
          body: string;
          timeoutMs: number;
        };
        const upstream = (await direct(inner.url, {
          method: inner.method,
          headers: inner.headers,
          body: inner.body || undefined,
        })) as {
          ok: boolean;
          status: number;
          statusText: string;
          text: () => Promise<string>;
        };
        const text = await upstream.text();
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => ({
            ok: upstream.ok,
            status: upstream.status,
            statusText: upstream.statusText,
            text,
          }),
        };
      }
      return direct(calledUrl, init);
    };
  }

  it("calls the API, extracts {title, content} JSON, and renders a PDF", async () => {
    const fetchMock = stubFetch(
      relay(async () =>
        response({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: "The Door",
                      content: "Once there was a door that opened by itself.",
                    }),
                  },
                ],
              },
            },
          ],
        })
      )
    );

    const result = await runWorkflow("sk-test", "Tell me a short story");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    const url = call[0] as string;
    const init = call[1] as RequestInit;
    expect(url).toBe("/api/relay");
    const inner = JSON.parse(String(init.body));
    expect(inner.url).toContain("/v1beta/models/gemini-2.0-flash:generateContent");
    expect(inner.url).toContain("key=sk-test");
    expect(inner.method).toBe("POST");
    const reqBody = JSON.parse(String(inner.body));
    expect(reqBody.contents[0].parts[0].text).toContain("dramatic story teller");
    expect(reqBody.contents[0].parts[0].text).toContain("Tell me a short story");
    expect(reqBody.generationConfig.temperature).toBe(0.2);
    expect(reqBody.generationConfig.maxOutputTokens).toBe(4096);
    expect(reqBody.generationConfig.responseMimeType).toBe("application/json");

    expect(result.outputs.pdf).toMatchObject({ kind: "pdf", mime: "application/pdf" });
    expect((result.outputs.pdf as { name: string }).name).toBe("ai-story.pdf");
    expect(result.outputs.title).toBe("The Door");
  });

  it("surfaces non-2xx responses with a helpful message", async () => {
    stubFetch(
      relay(async () => response({ error: { message: "API key not valid" } }, 400))
    );

    await expect(runWorkflow("sk-bad", "hello")).rejects.toThrow(/HTTP 400/);
  });

  it("extracts title/content from a fenced ```json response", async () => {
    stubFetch(
      relay(async () =>
        response({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '```json\n{"title":"The Door","content":"Once there was a door."}\n```',
                  },
                ],
              },
            },
          ],
        })
      )
    );

    const result = await runWorkflow("sk-test", "Tell me a short story");

    expect(result.outputs.title).toBe("The Door");
    expect(result.outputs.pdf).toMatchObject({ kind: "pdf", mime: "application/pdf" });
  });

  it("fails loudly instead of rendering a blank PDF when the model returns nothing", async () => {
    stubFetch(
      relay(async () => response({ candidates: [{ content: { parts: [] } }] }))
    );

    await expect(runWorkflow("sk-test", "hello")).rejects.toThrow(
      /Text input is empty/
    );
  });

  it("includes the system prompt + user prompt in the request", async () => {
    const fetchMock = stubFetch(
      relay(async () =>
        response({
          candidates: [
            { content: { parts: [{ text: '{"title":"T","content":"C"}' }] } },
          ],
        })
      )
    );

    await runWorkflow("sk-test", "Make me a poem about rain");

    const call = fetchMock.mock.calls[0];
    const init = call[1] as RequestInit;
    const inner = JSON.parse(String(init.body));
    const reqBody = JSON.parse(String(inner.body));
    const text = reqBody.contents[0].parts[0].text;
    expect(text).toMatch(/story teller/i);
    expect(text).toContain("Make me a poem about rain");
  });
});
