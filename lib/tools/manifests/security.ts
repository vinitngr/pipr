import type { ToolManifest } from "../types";
import { number, password, select, text, textarea } from "./helpers";

const token = [{ key: "token", label: "Token", type: "text" as const }];
const plain = [{ key: "text", label: "Text", type: "text" as const }];
const textOut = [{ key: "text", label: "Result", type: "text" as const }];

export const securityManifests: ToolManifest[] = [
  {
    id: "sec.keypair",
    kind: "core",
    name: "Key Pair",
    category: "security",
    description:
      "Generate an RSA key pair once, get every shape back: PEM public + private, an ssh-rsa public line, and ready-to-save key files.",
    icon: "key-square",
    keywords: ["ssh", "rsa", "keys", "public", "private", "pem", "generate"],
    runtime: "shared",
    inputs: [],
    outputs: [
      { key: "publicText", label: "Public key (PEM)", type: "text" },
      { key: "privateText", label: "Private key (PEM)", type: "text" },
      { key: "sshText", label: "Public key (ssh-rsa)", type: "text" },
    ],
    ui: { hideOutputs: ["sshText"] },
    params: [
      select("keySize", "Key size (bits)", ["2048", "3072", "4096"], "2048"),
      text("comment", "Comment (e.g. you@laptop)", ""),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).keyPair,
    }),
  },
  {
    id: "sec.crypt",
    kind: "core",
    name: "Encrypt / Decrypt Text",
    category: "security",
    description:
      "Password-protected AES-256-GCM. One full-fledged node, two tool views — Encrypt Text or Decrypt Text.",
    icon: "lock",
    keywords: ["cipher", "aes", "protect", "secret", "lock", "decrypt"],
    runtime: "shared",
    inputs: plain,
    outputs: textOut,
    params: [
      select("mode", "Mode", ["Encrypt", "Decrypt"], "Encrypt"),
      password("password", "Password"),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).crypt,
    }),
  },
  {
    id: "sec.encrypt",
    kind: "core",
    name: "Encrypt Text",
    category: "security",
    description:
      "Password-protected AES-256-GCM. The password never leaves your device; the output is a portable pipr1.… blob.",
    icon: "lock",
    keywords: ["cipher", "aes", "protect", "secret", "lock"],
    runtime: "shared",
    hidden: true,
    inputs: plain,
    outputs: textOut,
    params: [
      select("mode", "Mode", ["Encrypt", "Decrypt"], "Encrypt"),
      password("password", "Password"),
    ],
    ui: { hideParams: ["mode"] },
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).crypt,
    }),
  },
  {
    id: "sec.decrypt",
    kind: "core",
    name: "Decrypt Text",
    category: "security",
    description: "Open a pipr1.… blob made by Encrypt Text with the same password.",
    icon: "lock-open",
    keywords: ["cipher", "aes", "unlock", "open", "secret"],
    runtime: "shared",
    hidden: true,
    inputs: plain,
    outputs: textOut,
    params: [
      select("mode", "Mode", ["Encrypt", "Decrypt"], "Decrypt"),
      password("password", "Password"),
    ],
    ui: { hideParams: ["mode"] },
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).crypt,
    }),
  },
  {
    id: "sec.jwt",
    kind: "core",
    name: "JWT (Decode / Sign)",
    category: "security",
    description:
      "One node for both directions of a JSON Web Token — decode a token to read its parts, or sign a payload with a secret.",
    icon: "file-search",
    keywords: ["token", "auth", "bearer", "decode", "sign", "hmac"],
    runtime: "shared",
    inputs: token,
    outputs: [
      { key: "header", label: "Header", type: "json" },
      { key: "payload", label: "Payload", type: "json" },
      { key: "signature", label: "Signature", type: "text" },
      { key: "expired", label: "Expired", type: "boolean" },
      { key: "text", label: "Signed token", type: "text" },
    ],
    params: [
      select("mode", "Mode", ["Decode", "Sign"], "Decode"),
      password("secret", "Signing secret (Sign mode)"),
      textarea("payload", "Payload (Sign mode)", '{"sub":"user-1","name":"Ada"}'),
      number("expiresIn", "Expires in minutes (0 = never)", 0, { min: 0, max: 10080 }),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).jwt,
    }),
  },
  {
    id: "sec.jwtDecode",
    kind: "core",
    name: "JWT Decoder",
    category: "security",
    description:
      "Decode a JWT's header and payload without trusting it, and see whether it has expired.",
    icon: "file-search",
    keywords: ["token", "auth", "bearer", "decode", "expiry"],
    runtime: "shared",
    hidden: true,
    inputs: token,
    outputs: [
      { key: "header", label: "Header", type: "json" },
      { key: "payload", label: "Payload", type: "json" },
      { key: "signature", label: "Signature", type: "text" },
      { key: "expired", label: "Expired", type: "boolean" },
    ],
    params: [select("mode", "Mode", ["Decode", "Sign"], "Decode")],
    ui: { hideParams: ["mode"], hideOutputs: ["text"] },
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).jwt,
    }),
  },
  {
    id: "sec.jwtSign",
    kind: "core",
    name: "JWT Sign",
    category: "security",
    description:
      "Create an HS256-signed token from a JSON payload. For tests and demos — real services should issue tokens server-side.",
    icon: "binary",
    keywords: ["token", "hmac", "hs256", "auth", "encode", "sign"],
    runtime: "shared",
    hidden: true,
    inputs: [],
    outputs: [{ key: "text", label: "Signed token", type: "text" }],
    params: [
      select("mode", "Mode", ["Decode", "Sign"], "Sign"),
      password("secret", "Signing secret"),
      textarea("payload", "Payload (JSON)", '{"sub":"user-1","name":"Ada"}'),
      number("expiresIn", "Expires in (minutes, 0 = never)", 0, { min: 0, max: 10080 }),
    ],
    ui: {
      hideParams: ["mode"],
      hideOutputs: ["header", "payload", "signature", "expired"],
    },
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).jwt,
    }),
  },
  {
    id: "sec.string",
    kind: "core",
    name: "Random String",
    category: "security",
    description:
      "Cryptographically random string with a length slider — API keys, test data, coupon codes.",
    icon: "type",
    keywords: ["random", "generator", "token", "api key", "hex"],
    runtime: "shared",
    inputs: [],
    outputs: textOut,
    params: [
      number("length", "Length", 24, { min: 1, max: 256 }),
      select(
        "charset",
        "Characters",
        ["Alphanumeric", "Letters", "Digits", "Hex", "Symbols", "Custom"],
        "Alphanumeric"
      ),
      text("custom", "Custom characters (when set to Custom)", ""),
    ],
    load: async () => ({
      kind: "core",
      run: (await import("../impl/security")).randomString,
    }),
  },
];
