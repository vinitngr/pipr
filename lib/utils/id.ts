/** IDs must only be generated in event handlers or effects, never during render. */
const globalCrypto = (): Crypto => globalThis.crypto as Crypto;

export function uid(length = 10): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const values = globalCrypto().getRandomValues(new Uint8Array(length));
  let out = "";
  for (const value of values) out += alphabet[value % alphabet.length];
  return out;
}

export function uuid(): string {
  if (typeof globalThis.crypto !== "undefined" && "randomUUID" in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  const bytes = globalCrypto().getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b: number) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20
  )}-${hex.slice(20)}`;
}

/** Cryptographically random string from a character set. */
export function randomFrom(chars: string, n: number): string {
  if (!chars) chars = "abcdefghijklmnopqrstuvwxyz";
  const values = globalCrypto().getRandomValues(new Uint32Array(Math.max(1, n)));
  let out = "";
  for (let i = 0; i < n; i++) out += chars[values[i] % chars.length];
  return out;
}

export function workflowId(): string {
  return `wf${uid(10)}`;
}
