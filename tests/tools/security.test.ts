import { describe, expect, it } from "vitest";
import {
  crypt,
  decryptText,
  encryptText,
  jwt as jwtMaster,
  jwtDecode,
  jwtSign,
  keyPair,
  randomString,
} from "@/lib/tools/impl/security";
import { runImpl } from "../helpers/impl";

const run = runImpl;

function b64urlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

describe("tools/sec.keypair — the master key node", () => {
  it("hands out public + private PEM, ssh-rsa line and files", async () => {
    const result = await run(keyPair, {}, { keySize: "2048", comment: "ada@pipr" });
    expect(result.publicText).toMatch(/^-----BEGIN PUBLIC KEY-----\n/);
    expect(result.publicText).toMatch(/-----END PUBLIC KEY-----\n$/);
    expect(result.privateText).toMatch(/^-----BEGIN PRIVATE KEY-----\n/);
    // ssh-rsa wire format: 4-byte length 7 + "ssh-rsa" + mpints
    const sshLine = String(result.sshText).trim();
    expect(sshLine).toMatch(/^ssh-rsa AAAA/);
    const packet = Buffer.from(sshLine.slice(8), "base64");
    expect(packet.readUInt32BE(0)).toBe(7);
    expect(packet.subarray(4, 11).toString()).toBe("ssh-rsa");
    // exponent is 65537 by construction
    const expLen = packet.readUInt32BE(11);
    const expBytes = packet.subarray(15, 15 + expLen);
    expect(expBytes.reduce((acc, byte) => acc * 256 + byte, 0)).toBe(65537);
    // text outputs only — files are composed via file.textFile, not this node
    expect(result.publicFile).toBeUndefined();
    expect(result.privateFile).toBeUndefined();
  }, 30000);
});

describe("tools/sec.encrypt / sec.decrypt", () => {
  it("round-trips a message", async () => {
    const encrypted = await run(encryptText, { text: "meet me at 6" }, { password: "s3cret!" });
    const blob = encrypted.text as string;
    expect(blob.startsWith("pipr1.")).toBe(true);
    const decrypted = await run(decryptText, { text: blob }, { password: "s3cret!" });
    expect(decrypted.text).toBe("meet me at 6");
  });

  it("rejects the wrong password and tampered blobs", async () => {
    const encrypted = await run(encryptText, { text: "top secret" }, { password: "right" });
    await expect(
      run(decryptText, { text: encrypted.text }, { password: "wrong" })
    ).rejects.toThrow(/wrong password|changed/i);
    const tampered = `pipr1.${String(encrypted.text).split(".").slice(1).join(".")}`
      .split(".")
      .map((part, index) => (index === 3 ? "AAAA" : part))
      .join(".");
    await expect(
      run(decryptText, { text: tampered }, { password: "right" })
    ).rejects.toThrow();
  });

  it("refuses to run without text or password", async () => {
    await expect(run(encryptText, { text: "" }, { password: "x" })).rejects.toThrow(/text/i);
    await expect(run(encryptText, { text: "hi" }, {})).rejects.toThrow(/password/i);
  });

  it("does not produce the same blob twice (random salt/iv)", async () => {
    const first = await run(encryptText, { text: "same" }, { password: "k" });
    const second = await run(encryptText, { text: "same" }, { password: "k" });
    expect(first.text).not.toBe(second.text);
  });
});

describe("tools/sec.jwt — decode", () => {
  it("decodes header, payload and expiry state", async () => {
    const token = `${b64urlJson({ alg: "HS256", typ: "JWT" })}.${b64urlJson({
      sub: "user-1",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.sig`;
    const result = await run(jwtDecode, { token }, {});
    expect(result.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect((result.payload as Record<string, unknown>).sub).toBe("user-1");
    expect(result.expired).toBe(false);
    expect(result.signature).toBe("sig");
  });

  it("flags expired tokens", async () => {
    const token = `${b64urlJson({ alg: "HS256" })}.${b64urlJson({
      exp: Math.floor(Date.now() / 1000) - 60,
    })}.x`;
    const result = await run(jwtDecode, { token }, {});
    expect(result.expired).toBe(true);
  });

  it("accepts a Bearer prefix and rejects garbage", async () => {
    const token = `Bearer ${b64urlJson({ alg: "none" })}.${b64urlJson({ a: 1 })}`;
    const result = await run(jwtDecode, { token }, {});
    expect((result.payload as Record<string, unknown>).a).toBe(1);
    await expect(run(jwtDecode, { token: "not.a.token.at.all" }, {})).rejects.toThrow(/not a jwt/i);
    const brokenJson = `${Buffer.from("{oops", "utf8").toString("base64url")}.${b64urlJson({})}`;
    await expect(run(jwtDecode, { token: brokenJson }, {})).rejects.toThrow(/not valid json/i);
  });
});

describe("tools/sec.jwtSign — encode", () => {
  it("signs HS256 tokens that decode back", async () => {
    const signed = await run(
      jwtSign,
      {},
      { secret: "shhh", payload: '{"sub":"42","role":"admin"}', expiresIn: 0 }
    );
    const token = signed.text as string;
    expect(token.split(".")).toHaveLength(3);
    const decoded = await run(jwtDecode, { token }, {});
    expect((decoded.payload as Record<string, unknown>).role).toBe("admin");
    // Signature must verify with HMAC-SHA256
    const crypto = await import("node:crypto");
    const expected = crypto
      .createHmac("sha256", "shhh")
      .update(token.split(".").slice(0, 2).join("."))
      .digest("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    expect(token.split(".")[2]).toBe(expected);
  });

  it("adds exp when expiresIn is set and needs a secret", async () => {
    const signed = await run(
      jwtSign,
      {},
      { secret: "k", payload: "{}", expiresIn: 30 }
    );
    const decoded = await run(jwtDecode, { token: signed.text }, {});
    expect(decoded.expired).toBe(false);
    expect((decoded.payload as Record<string, unknown>).exp).toBeGreaterThan(
      Math.floor(Date.now() / 1000) + 60
    );
    await expect(run(jwtSign, {}, { payload: "{}" })).rejects.toThrow(/secret/i);
    await expect(
      run(jwtSign, {}, { secret: "k", payload: "not json" })
    ).rejects.toThrow(/json/i);
  });
});

describe("tools/sec.string", () => {
  it("honors length and charset", async () => {
    const result = await run(randomString, {}, { length: 24, charset: "Digits" });
    expect(String(result.text)).toHaveLength(24);
    expect(String(result.text)).toMatch(/^\d+$/);
    const hex = await run(randomString, {}, { length: 40, charset: "Hex" });
    expect(String(hex.text)).toMatch(/^[0-9a-f]+$/);
  });

  it("supports custom alphabets and clamps lengths", async () => {
    const result = await run(randomString, {}, { length: 12, charset: "Custom", custom: "ab" });
    expect(String(result.text)).toMatch(/^[ab]+$/);
    expect(String(result.text)).toHaveLength(12);
    const tiny = await run(randomString, {}, { length: 0 });
    expect(String(tiny.text)).toHaveLength(1);
  });
});

describe("tools/sec.crypt — the full-fledged encrypt/decrypt node", () => {
  it("dispatches to encrypt by default and round-trips via decrypt", async () => {
    const enc = await run(crypt, { text: "hi" }, { mode: "Encrypt", password: "k" });
    expect(String(enc.text).startsWith("pipr1.")).toBe(true);
    const dec = await run(crypt, { text: enc.text }, { mode: "Decrypt", password: "k" });
    expect(dec.text).toBe("hi");
  });

  it("encrypts without an explicit mode (defaults to encrypt)", async () => {
    const enc = await run(crypt, { text: "x" }, { password: "k" });
    expect(String(enc.text).startsWith("pipr1.")).toBe(true);
  });
});

describe("tools/sec.jwt — the full-fledged decode/sign node", () => {
  it("decodes when mode=Decode", async () => {
    const token = `${b64urlJson({ alg: "HS256" })}.${b64urlJson({ sub: "1" })}.sig`;
    const result = await run(jwtMaster, { token }, { mode: "Decode" });
    expect((result.payload as Record<string, unknown>).sub).toBe("1");
    expect(result.text).toBeUndefined();
  });

  it("signs when mode=Sign", async () => {
    const result = await run(
      jwtMaster,
      {},
      { mode: "Sign", secret: "k", payload: '{"sub":"1"}', expiresIn: 0 }
    );
    const decoded = await run(jwtMaster, { token: result.text }, { mode: "Decode" });
    expect((decoded.payload as Record<string, unknown>).sub).toBe("1");
    expect(decoded.header).toEqual({ alg: "HS256", typ: "JWT" });
  });
});
