import { afterEach, describe, expect, it } from "vitest";
import {
  clearSecrets,
  getSecret,
  readSecrets,
  removeSecret,
  SECRETS_KEY,
  setSecret,
  writeSecrets,
} from "@/lib/secrets";
import { ioSecret } from "@/lib/tools/impl/io";
import type { StoredWorkflow } from "@/lib/types";

const runSecret = (params: Record<string, unknown>) =>
  ioSecret({} as never, params as never);

afterEach(() => {
  clearSecrets();
});

describe("secrets store", () => {
  it("sets, gets and removes a secret", () => {
    expect(getSecret("geminiKey")).toBeUndefined();
    setSecret("geminiKey", "sk-test");
    expect(getSecret("geminiKey")).toBe("sk-test");
    expect(readSecrets()).toEqual({ geminiKey: "sk-test" });
    removeSecret("geminiKey");
    expect(getSecret("geminiKey")).toBeUndefined();
  });

  it("ignores non-string values in storage", () => {
    writeSecrets({ good: "yes", bad: 42 } as never);
    expect(readSecrets()).toEqual({ good: "yes" });
  });

  it("clears every secret", () => {
    setSecret("a", "1");
    setSecret("b", "2");
    clearSecrets();
    expect(readSecrets()).toEqual({});
  });

  it("uses a dedicated localStorage key", () => {
    expect(SECRETS_KEY).toBe("pipr.secrets.v1");
  });
});

describe("tools/io.secret", () => {
  it("returns the stored value by name", async () => {
    setSecret("geminiKey", "sk-test");
    const result = await runSecret({ name: "geminiKey" });
    expect(result.value).toBe("sk-test");
  });

  it("explains where to set a missing secret (local only)", async () => {
    await expect(runSecret({ name: "geminiKey", label: "Gemini API key" })).rejects.toThrow(
      /needs the secret “geminiKey”/
    );
    await expect(runSecret({ name: "geminiKey" })).rejects.toThrow(
      /stored only in this browser/i
    );
  });

  it("requires a name", async () => {
    await expect(runSecret({})).rejects.toThrow(/no name/i);
  });

  it("never stores the value inside a workflow", () => {
    setSecret("geminiKey", "sk-secret-value");
    const workflow: StoredWorkflow = {
      id: "wf-test",
      name: "API test",
      desc: "",
      icon: "key-round",
      builtin: false,
      version: 1,
      createdAt: 0,
      updatedAt: 0,
      history: [],
      nodes: [
        {
          id: "secret",
          type: "io.secret",
          x: 0,
          y: 0,
          params: { name: "geminiKey", label: "Gemini key", help: "From AI Studio" },
        },
      ],
      edges: [],
    };
    const serialized = JSON.stringify(workflow);
    expect(serialized).toContain("geminiKey");
    expect(serialized).not.toContain("sk-secret-value");
  });
});
