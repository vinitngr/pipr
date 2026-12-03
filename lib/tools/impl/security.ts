import type { ParamValue, Value } from "@/lib/types";
import { randomFrom } from "@/lib/utils/id";

/**
 * One implementation module behind every Security tool: key pairs,
 * password-based encryption, JWT and random data. The manifests stay thin —
 * the logic lives here exactly once.
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function utf8(text: string): Uint8Array {
  return encoder.encode(text);
}

/** TS's stricter ArrayBuffer generics — crypto wants a plain BufferSource. */
function buf(value: Uint8Array): BufferSource {
  return value as unknown as BufferSource;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  let padded = text.replace(/-/g, "+").replace(/_/g, "/");
  while (padded.length % 4) padded += "=";
  return fromBase64(padded);
}

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

// ------------------------------------------------------------------- key pair

function toPem(bytes: Uint8Array, label: string): string {
  const base64 = toBase64(bytes);
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

/** Minimal DER walk: read a length-prefixed tag at `index`. */
function derRead(bytes: Uint8Array, index: number): { tag: number; start: number; end: number } {
  const tag = bytes[index];
  let cursor = index + 1;
  let length = bytes[cursor++];
  if (length & 0x80) {
    const byteCount = length & 0x7f;
    length = 0;
    for (let i = 0; i < byteCount; i++) length = length * 256 + bytes[cursor++];
  }
  return { tag, start: cursor, end: cursor + length };
}

/** ssh-rsa wire format: "ssh-rsa" + mpint(exponent) + mpint(modulus). */
function sshRsaKey(modulus: Uint8Array, exponent: Uint8Array): string {
  const mpint = (value: Uint8Array): Uint8Array => {
    let start = 0;
    while (start < value.length - 1 && value[start] === 0) start++;
    const body = value.slice(start);
    const needsZero = body.length === 0 || body[0] & 0x80;
    const bodyFinal = needsZero ? new Uint8Array([0, ...body]) : body;
    const out = new Uint8Array(4 + bodyFinal.length);
    new DataView(out.buffer).setUint32(0, bodyFinal.length);
    out.set(bodyFinal, 4);
    return out;
  };
  const label = utf8("ssh-rsa");
  const prefix = new Uint8Array(4);
  new DataView(prefix.buffer).setUint32(0, label.length);
  const parts = [prefix, label, mpint(exponent), mpint(modulus)];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const packet = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    packet.set(part, offset);
    offset += part.length;
  }
  return `ssh-rsa ${toBase64(packet)}`;
}

/** Read the RSA modulus/exponent out of a SPKI (public key) DER blob. */
function rsaPublicParts(spki: Uint8Array): { modulus: Uint8Array; exponent: Uint8Array } {
  const outer = derRead(spki, 0); // SubjectPublicKeyInfo SEQUENCE
  let cursor = outer.start;
  const algorithm = derRead(spki, cursor); // AlgorithmIdentifier SEQUENCE
  cursor = algorithm.end;
  const bitString = derRead(spki, cursor);
  const keyBytes = spki.slice(bitString.start + 1, bitString.end); // skip unused-bits byte
  const keySequence = derRead(keyBytes, 0); // RSAPublicKey SEQUENCE
  const modulusField = derRead(keyBytes, keySequence.start);
  const exponentField = derRead(keyBytes, modulusField.end);
  return {
    modulus: keyBytes.slice(modulusField.start, modulusField.end),
    exponent: keyBytes.slice(exponentField.start, exponentField.end),
  };
}

/**
 * The master key node: generates one RSA pair and hands out the shapes a
 * person needs as text — both PEM blocks and the ssh-rsa public line. Need
 * files? Wire the texts into `file.textFile` — that node's job, not this one's.
 */
export async function keyPair(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const size = [2048, 3072, 4096].includes(Number(params.keySize))
    ? Number(params.keySize)
    : 2048;
  const comment = String(params.comment ?? "").trim();
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: size,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  const privatePem = toPem(pkcs8, "PRIVATE KEY");
  const publicPem = toPem(spki, "PUBLIC KEY");
  const { modulus, exponent } = rsaPublicParts(spki);
  const sshLine = `${sshRsaKey(modulus, exponent)}${comment ? ` ${comment}` : ""}`;
  return {
    publicText: publicPem,
    privateText: privatePem,
    sshText: `${sshLine}\n`,
  };
}

// ------------------------------------------------------------------ passwords

const CHARSET_SETS: Record<string, string> = {
  Alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
  Letters: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  Digits: "0123456789",
  Hex: "0123456789abcdef",
  Symbols: "!@#$%^&*-_=+?",
};

export async function randomString(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  let charset = CHARSET_SETS[String(params.charset)] ?? CHARSET_SETS.Alphanumeric;
  if (String(params.charset) === "Custom") {
    charset = String(params.custom ?? "").slice(0, 256) || CHARSET_SETS.Alphanumeric;
  }
  const rawLength = Number(params.length);
  const length = Math.max(1, Math.min(256, Number.isFinite(rawLength) ? rawLength : 16));
  return { text: randomFrom(charset, length) };
}

// -------------------------------------------------------------------- crypto

const ENVELOPE = "pipr1";
const PBKDF2_ITERATIONS = 210_000;

async function deriveKey(
  password: string,
  salt: Uint8Array,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", buf(utf8(password)), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: buf(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usages
  );
}

export async function encryptText(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const text = String(inputs.text ?? "");
  const password = String(params.password ?? "");
  if (!text) throw new Error("Type some text to encrypt");
  if (!password) throw new Error("Set a password to encrypt with");
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(password, salt, ["encrypt"]);
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(utf8(text)))
  );
  return {
    text: `${ENVELOPE}.${toBase64(salt)}.${toBase64(iv)}.${toBase64(data)}`,
  };
}

export async function decryptText(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const token = String(inputs.text ?? "").trim();
  const password = String(params.password ?? "");
  if (!token) throw new Error("Paste the encrypted text");
  if (!password) throw new Error("Set the password it was encrypted with");
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== ENVELOPE) {
    throw new Error("Not a Pipr-encrypted message — it should start with pipr1.");
  }
  const salt = fromBase64(parts[1]);
  const iv = fromBase64(parts[2]);
  const data = fromBase64(parts[3]);
  const key = await deriveKey(password, salt, ["decrypt"]);
  let plain: Uint8Array;
  try {
    plain = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(data))
    );
  } catch {
    throw new Error("Wrong password or the text was changed");
  }
  return { text: decoder.decode(plain) };
}

// ------------------------------------------------------------------------ JWT

export async function jwtDecode(
  inputs: Record<string, Value>
): Promise<Record<string, Value>> {
  const token = String(inputs.token ?? "")
    .trim()
    .replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error("Not a JWT — expected header.payload[.signature]");
  }
  const decodePart = (part: string, label: string, isHeader = false): Value => {
    let text: string;
    try {
      text = decoder.decode(fromBase64Url(part));
    } catch {
      throw new Error(isHeader ? "Not a JWT — expected header.payload[.signature]" : `${label} is not valid base64url`);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new Error(isHeader ? "Not a JWT — the header is not valid JSON" : `${label} is not valid JSON`);
    }
    return parsed as Value;
  };
  const header = decodePart(parts[0], "Header", true);
  const payload = decodePart(parts[1], "Payload");
  const exp =
    payload && typeof payload === "object" && "exp" in (payload as Record<string, unknown>)
      ? Number((payload as Record<string, unknown>).exp)
      : NaN;
  return {
    header,
    payload,
    signature: parts[2] ?? "",
    expired: Number.isFinite(exp) ? exp * 1000 < Date.now() : false,
  };
}

export async function jwtSign(
  _inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const secret = String(params.secret ?? "");
  if (!secret) throw new Error("Set a secret to sign with");
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(String(params.payload || "{}")) as Record<string, unknown>;
  } catch {
    throw new Error("Payload must be valid JSON, e.g. {\"sub\":\"123\"}");
  }
  const minutes = Number(params.expiresIn);
  if (Number.isFinite(minutes) && minutes > 0) {
    payload.exp = Math.floor(Date.now() / 1000) + Math.floor(minutes * 60);
  }
  const header = { alg: "HS256", typ: "JWT" };
  const unsigned = `${toBase64Url(utf8(JSON.stringify(header)))}.${toBase64Url(
    utf8(JSON.stringify(payload))
  )}`;
  const key = await crypto.subtle.importKey(
    "raw",
    buf(utf8(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, buf(utf8(unsigned))));
  return { text: `${unsigned}.${toBase64Url(signature)}` };
}

// ----------------------------------------------------------- master nodes
//
// These dispatchers are the "full-fledged" nodes the workflow editor drags.
// The catalog shows the master; the tool pages `/tools/sec.encrypt`,
// `/tools/sec.decrypt`, `/tools/sec.jwt`, `/tools/sec.jwtSign` are the
// specialized views with `mode` (and other knobs) pre-fixed by the manifest.

export async function crypt(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const mode = String(params.mode ?? "encrypt").toLowerCase();
  if (mode === "decrypt") return decryptText(inputs, params);
  return encryptText(inputs, params);
}

export async function jwt(
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>
): Promise<Record<string, Value>> {
  const mode = String(params.mode ?? "decode").toLowerCase();
  if (mode === "sign") return jwtSign(inputs, params);
  return jwtDecode(inputs);
}
