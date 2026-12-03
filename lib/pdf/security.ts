import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFString,
} from "pdf-lib";
import { concatBytes, toHex } from "@/lib/utils/bytes";
import {
  aesDecrypt,
  computeKey,
  computeO,
  computeU,
  objKey,
  ownerKey,
  padPw,
  rc4,
  PDF_PAD,
} from "@/lib/utils/crypto";

export interface EncryptOptions {
  userPw: string;
  ownerPw?: string;
  print?: boolean;
  copy?: boolean;
  modify?: boolean;
  annotate?: boolean;
}

const nameOf = (value: unknown): string =>
  value && typeof value === "object" && "toString" in value
    ? String(value)
    : "";

const numberOf = (value: unknown): number | undefined =>
  value instanceof PDFNumber ? value.asNumber() : undefined;

const streamType = (stream: PDFRawStream): string => {
  const type = stream.dict.get(PDFName.of("Type"));
  return type ? nameOf(type) : "";
};

async function walkStrings(
  obj: unknown,
  transform: (bytes: Uint8Array) => Promise<Uint8Array> | Uint8Array
): Promise<void> {
  const transformValue = async (
    value: unknown
  ): Promise<PDFHexString | null> => {
    if (value instanceof PDFString || value instanceof PDFHexString) {
      return PDFHexString.of(toHex(await transform(value.asBytes())));
    }
    return null;
  };

  if (obj instanceof PDFDict) {
    for (const [key, value] of obj.entries()) {
      const replaced = await transformValue(value);
      if (replaced) obj.set(key, replaced);
      else await walkStrings(value, transform);
    }
  } else if (obj instanceof PDFArray) {
    for (let i = 0; i < obj.size(); i++) {
      const replaced = await transformValue(obj.get(i));
      if (replaced) obj.set(i, replaced);
      else await walkStrings(obj.get(i), transform);
    }
  }
}

/** RC4-128 PDF standard security handler (Revision 3). */
export async function encryptPdf(
  bytes: Uint8Array,
  options: EncryptOptions
): Promise<Uint8Array> {
  let doc = await PDFDocument.load(bytes, { updateMetadata: false });
  doc = await PDFDocument.load(
    await doc.save({ useObjectStreams: false }),
    { updateMetadata: false }
  );

  const context = doc.context;
  const revision = 3;
  const keyLength = 16;
  const fileId = (globalThis.crypto as Crypto).getRandomValues(new Uint8Array(16));

  let permissions = -3904;
  if (options.print) permissions |= 4 | 2048;
  if (options.modify) permissions |= 8 | 1024;
  if (options.copy) permissions |= 16 | 512;
  if (options.annotate) permissions |= 32 | 256;

  const ownerPassword = options.ownerPw || options.userPw;
  const O = computeO(ownerPassword, options.userPw, revision, keyLength);
  const key = computeKey(
    padPw(options.userPw),
    O,
    permissions,
    fileId,
    revision,
    keyLength
  );
  const U = computeU(key, fileId, revision);

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    const objectKey = objKey(
      key,
      ref.objectNumber,
      ref.generationNumber,
      false
    );
    const transform = (data: Uint8Array) => rc4(objectKey, data);

    if (obj instanceof PDFRawStream) {
      if (["/XRef", "/ObjStm"].includes(streamType(obj))) continue;
      await walkStrings(obj.dict, transform);
      const encoded = rc4(objectKey, obj.contents);
      context.assign(
        ref,
        PDFRawStream.of(obj.dict, encoded as unknown as Uint8Array<ArrayBuffer>)
      );
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      await walkStrings(obj, transform);
    } else if (obj instanceof PDFString || obj instanceof PDFHexString) {
      context.assign(
        ref,
        PDFHexString.of(toHex(rc4(objectKey, obj.asBytes())))
      );
    }
  }

  const encryptRef = context.register(
    context.obj({
      Filter: "Standard",
      V: 2,
      R: 3,
      Length: 128,
      P: permissions,
      O: PDFHexString.of(toHex(O)),
      U: PDFHexString.of(toHex(U)),
    })
  );

  context.trailerInfo.Encrypt = encryptRef;
  const id = PDFHexString.of(toHex(fileId));
  context.trailerInfo.ID = context.obj([id, id]);

  return doc.save({
    useObjectStreams: false,
    updateFieldAppearances: false,
    addDefaultPage: false,
  });
}

export async function decryptPdf(
  bytes: Uint8Array,
  password: string
): Promise<Uint8Array> {
  try {
    return await decryptPdfInner(bytes, password);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/password|not supported/i.test(message)) throw error;
    throw new Error(
      `Could not decrypt this PDF in the browser (${message}). AES-256 and encrypted object streams are not supported.`
    );
  }
}

async function decryptPdfInner(
  bytes: Uint8Array,
  password: string
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const context = doc.context;
  const encryptRef = context.trailerInfo.Encrypt;
  if (!encryptRef) return bytes;

  const encrypt = context.lookup(encryptRef);
  if (!(encrypt instanceof PDFDict)) {
    throw new Error("Invalid encryption dictionary");
  }
  const get = (name: string) => encrypt.get(PDFName.of(name));

  const V = numberOf(get("V")) ?? 0;
  const R = numberOf(get("R")) ?? 2;
  const P = numberOf(get("P")) ?? 0;
  if (V >= 5 || R >= 5) {
    throw new Error(
      "AES-256 encrypted PDFs are not supported (RC4 40/128 and AES-128 are)"
    );
  }
  if (nameOf(get("Filter")) !== "/Standard") {
    throw new Error("Only password (Standard) security is supported");
  }

  const O = (get("O") as PDFString).asBytes();
  const U = (get("U") as PDFString).asBytes();
  const encryptMetadata = !(get("EncryptMetadata") instanceof PDFBool)
    ? true
    : (get("EncryptMetadata") as PDFBool).asBoolean();

  const idArray = context.lookup(context.trailerInfo.ID);
  const id0 = idArray
    ? (context.lookup((idArray as PDFArray).get(0)) as PDFString).asBytes()
    : new Uint8Array(0);

  let keyLength = V === 1 ? 5 : (numberOf(get("Length")) ?? 40) / 8;
  let aesStreams = false;
  let aesStrings = false;
  let identityStreams = false;
  let identityStrings = false;

  if (V === 4) {
    keyLength = 16;
    const cryptFilter = context.lookup(get("CF"));
    const methodFor = (name: unknown): string => {
      if (!name || nameOf(name) === "/Identity") return "id";
      const dictionary =
        cryptFilter instanceof PDFDict
          ? context.lookup(
              cryptFilter.get(PDFName.of(nameOf(name).slice(1)))
            )
          : undefined;
      return dictionary instanceof PDFDict
        ? nameOf(dictionary.get(PDFName.of("CFM")))
        : "id";
    };
    const streamMethod = methodFor(get("StmF"));
    const stringMethod = methodFor(get("StrF"));
    aesStreams = streamMethod === "/AESV2";
    aesStrings = stringMethod === "/AESV2";
    identityStreams = streamMethod === "id";
    identityStrings = stringMethod === "id";
    if (streamMethod === "/AESV3" || stringMethod === "/AESV3") {
      throw new Error("AES-256 not supported");
    }
  }

  const check = (candidate: Uint8Array): boolean => {
    const u = computeU(candidate, id0, R);
    const length = R === 2 ? 32 : 16;
    for (let i = 0; i < length; i++) {
      if (u[i] !== U[i]) return false;
    }
    return true;
  };

  let key = computeKey(
    padPw(password),
    O,
    P,
    id0,
    R,
    keyLength,
    encryptMetadata
  );
  if (!check(key)) {
    const ok = ownerKey(password, R, keyLength);
    let userPassword = O.slice(0, 32) as Uint8Array<ArrayBuffer>;
    if (R === 2) {
      userPassword = rc4(ok, userPassword) as Uint8Array<ArrayBuffer>;
    } else {
      for (let i = 19; i >= 0; i--) {
        userPassword = rc4(
          Uint8Array.from(ok.map((b) => b ^ i)),
          userPassword
        ) as Uint8Array<ArrayBuffer>;
      }
    }
    key = computeKey(
      userPassword,
      O,
      P,
      id0,
      R,
      keyLength,
      encryptMetadata
    );
    if (!check(key)) throw new Error("Wrong password");
  }

  const encryptObjectNumber =
    encryptRef instanceof PDFRef ? encryptRef.objectNumber : -1;

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (ref.objectNumber === encryptObjectNumber) continue;
    const streamKey = objKey(
      key,
      ref.objectNumber,
      ref.generationNumber,
      aesStreams
    );
    const stringKey = objKey(
      key,
      ref.objectNumber,
      ref.generationNumber,
      aesStrings
    );
    const transformString = async (data: Uint8Array) =>
      identityStrings
        ? data
        : aesStrings
          ? await aesDecrypt(stringKey, data)
          : rc4(stringKey, data);

    if (obj instanceof PDFRawStream) {
      const type = streamType(obj);
      if (type === "/XRef") {
        context.delete(ref);
        continue;
      }
      await walkStrings(obj.dict, transformString);
      if (identityStreams || (type === "/Metadata" && !encryptMetadata)) {
        continue;
      }
      const decoded = aesStreams
        ? await aesDecrypt(streamKey, obj.contents)
        : rc4(streamKey, obj.contents);
      context.assign(
        ref,
        PDFRawStream.of(obj.dict, decoded as unknown as Uint8Array<ArrayBuffer>)
      );
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      await walkStrings(obj, transformString);
    } else if (obj instanceof PDFString || obj instanceof PDFHexString) {
      context.assign(
        ref,
        PDFHexString.of(toHex(await transformString(obj.asBytes())))
      );
    }
  }

  delete context.trailerInfo.Encrypt;
  if (encryptRef instanceof PDFRef) context.delete(encryptRef);

  const cleaned = await PDFDocument.load(
    await doc.save({
      useObjectStreams: false,
      updateFieldAppearances: false,
      addDefaultPage: false,
    }),
    { updateMetadata: false }
  );
  return cleaned.save();
}

export { PDF_PAD, concatBytes };
