import { describe, expect, it } from "vitest";
import { bytesToBase64, concatBytes, hexToBytes, toHex } from "@/lib/utils/bytes";

describe("utils/bytes", () => {
  it("round trips hex", () => {
    const input = new Uint8Array([0, 1, 2, 254, 255]);
    expect(hexToBytes(toHex(input))).toEqual(input);
  });

  it("concatenates bytes", () => {
    const out = concatBytes(new Uint8Array([1]), new Uint8Array([2, 3]));
    expect(Array.from(out)).toEqual([1, 2, 3]);
  });

  it("round trips base64", () => {
    const input = new Uint8Array([72, 101, 108, 108, 111]);
    expect(bytesToBase64(input)).toBe("SGVsbG8=");
  });
});
