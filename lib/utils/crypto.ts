import { concatBytes } from "./bytes";

/* ------------------------------------------------------------------ MD5 */

const MD5_K = Int32Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0
);

const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

export function md5(bytes: Uint8Array): Uint8Array {
  const len = bytes.length;
  const total = (((len + 8) >> 6) + 1) * 64;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;

  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, (len * 8) >>> 0, true);
  dv.setUint32(total - 4, Math.floor(len / 0x20000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89 | 0;
  let c0 = 0x98badcfe | 0;
  let d0 = 0x10325476;
  const M = new Int32Array(16);

  for (let offset = 0; offset < total; offset += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getInt32(offset + i * 4, true);
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const s = MD5_S[(i >> 4) * 4 + (i & 3)];
      F = (F + A + MD5_K[i] + M[g]) | 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s) | (F >>> (32 - s)))) | 0;
    }

    a0 = (a0 + A) | 0;
    b0 = (b0 + B) | 0;
    c0 = (c0 + C) | 0;
    d0 = (d0 + D) | 0;
  }

  const out = new Uint8Array(16);
  const o = new DataView(out.buffer);
  o.setInt32(0, a0, true);
  o.setInt32(4, b0, true);
  o.setInt32(8, c0, true);
  o.setInt32(12, d0, true);
  return out;
}

/* ------------------------------------------------------------------ RC4 */

export function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) & 255;
    const t = S[i];
    S[i] = S[j];
    S[j] = t;
  }
  const out = new Uint8Array(data.length);
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255;
    j = (j + S[i]) & 255;
    const t = S[i];
    S[i] = S[j];
    S[j] = t;
    out[k] = data[k] ^ S[(S[i] + S[j]) & 255];
  }
  return out;
}

/* -------------------------------------------------- PDF standard security */

export const PDF_PAD = Uint8Array.from(
  "28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A".match(
    /../g
  )!,
  (x) => parseInt(x, 16)
);

export function padPw(password: string): Uint8Array {
  const bytes = Uint8Array.from(String(password || ""), (c) =>
    c.charCodeAt(0) & 255
  ).slice(0, 32);
  return concatBytes(bytes, PDF_PAD.slice(0, 32 - bytes.length));
}

const int32le = (n: number): Uint8Array => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setInt32(0, n, true);
  return b;
};

export function ownerKey(ownerPw: string, R: number, keyLen: number): Uint8Array {
  let h = md5(padPw(ownerPw));
  if (R >= 3) {
    for (let i = 0; i < 50; i++) h = md5(h.slice(0, keyLen));
  }
  return h.slice(0, keyLen);
}

export function computeO(
  ownerPw: string,
  userPw: string,
  R: number,
  keyLen: number
): Uint8Array {
  const key = ownerKey(ownerPw || userPw, R, keyLen);
  let o = rc4(key, padPw(userPw));
  if (R >= 3) {
    for (let i = 1; i <= 19; i++) {
      o = rc4(
        key.map((b) => b ^ i),
        o
      );
    }
  }
  return o;
}

export function computeKey(
  paddedPw: Uint8Array,
  O: Uint8Array,
  P: number,
  id0: Uint8Array,
  R: number,
  keyLen: number,
  encMeta = true
): Uint8Array {
  let h = md5(
    concatBytes(
      paddedPw,
      O.slice(0, 32),
      int32le(P),
      id0,
      R >= 4 && !encMeta ? new Uint8Array([255, 255, 255, 255]) : new Uint8Array(0)
    )
  );
  if (R >= 3) {
    for (let i = 0; i < 50; i++) h = md5(h.slice(0, keyLen));
  }
  return h.slice(0, keyLen);
}

export function computeU(
  key: Uint8Array,
  id0: Uint8Array,
  R: number
): Uint8Array {
  if (R === 2) return rc4(key, PDF_PAD);
  let x = rc4(key, md5(concatBytes(PDF_PAD, id0)));
  for (let i = 1; i <= 19; i++) {
    x = rc4(
      key.map((b) => b ^ i),
      x
    );
  }
  return concatBytes(x, new Uint8Array(16));
}

export function objKey(
  key: Uint8Array,
  num: number,
  gen: number,
  aes: boolean
): Uint8Array {
  const salt = aes
    ? new Uint8Array([0x73, 0x41, 0x6c, 0x54])
    : new Uint8Array(0);
  return md5(
    concatBytes(
      key,
      new Uint8Array([
        num & 255,
        (num >> 8) & 255,
        (num >> 16) & 255,
        gen & 255,
        (gen >> 8) & 255,
      ]),
      salt
    )
  ).slice(0, Math.min(key.length + 5, 16));
}

/* ------------------------------------------------------------------ AES */

export async function aesDecrypt(
  key: Uint8Array,
  data: Uint8Array
): Promise<Uint8Array> {
  if (data.length < 32) return new Uint8Array(0);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    "AES-CBC",
    false,
    ["decrypt"]
  );
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { name: "AES-CBC", iv: data.slice(0, 16) as BufferSource },
      cryptoKey,
      data.slice(16) as BufferSource
    )
  );
}

export async function aesEncrypt(
  key: Uint8Array,
  data: Uint8Array
): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    "AES-CBC",
    false,
    ["encrypt"]
  );
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-CBC", iv: iv as BufferSource },
      cryptoKey,
      data as BufferSource
    )
  );
  return concatBytes(iv, encrypted);
}

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}
