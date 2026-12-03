import { describe, expect, it } from "vitest";
import {
  countMatches,
  matchBoxes,
  matchesInText,
  redactParams,
  type TextItemBox,
} from "@/lib/pdf/redact";

const item = (text: string, x = 72, baselineY = 700, width = 200, height = 12): TextItemBox => ({
  text,
  x,
  baselineY,
  width,
  height,
});

const all = {
  email: true,
  phone: true,
  card: true,
  numbers: false,
  urls: false,
  words: [],
  regex: "",
  wholeLine: false,
};

describe("redact matcher", () => {
  it("finds emails, phones and cards", () => {
    const matches = matchesInText(
      "Contact ada@pipr.app or +91 98765 43210, card 4111 1111 1111 1111.",
      all
    );
    const covered = matches.map((m) => "Contact ada@pipr.app or +91 98765 43210, card 4111 1111 1111 1111.".slice(m.index, m.index + m.length));
    expect(covered.some((t) => t.includes("ada@pipr.app"))).toBe(true);
    expect(covered.some((t) => t.includes("98765 43210"))).toBe(true);
    expect(covered.some((t) => t.includes("4111 1111 1111 1111"))).toBe(true);
  });

  it("matches custom words case-insensitively and overlaps nothing twice", () => {
    const matches = matchesInText("Acme Corp — acme shipping", {
      ...all,
      email: false,
      phone: false,
      card: false,
      words: ["Acme"],
    });
    expect(matches).toHaveLength(2);
    const source = "Acme Corp — acme shipping";
    expect(source.slice(matches[0].index, matches[0].index + matches[0].length)).toBe("Acme");
    expect(source.slice(matches[1].index, matches[1].index + matches[1].length)).toBe("acme");
  });

  it("supports custom regex and rejects broken patterns", () => {
    const matches = matchesInText("Order A-100 and B-200", { ...all, email: false, phone: false, card: false, regex: "[A-Z]-\\d{3}" });
    expect(matches).toHaveLength(2);
    expect(() =>
      matchesInText("hello", { ...all, email: false, phone: false, card: false, regex: "([a-z" })
    ).toThrow(/invalid redaction regex/i);
  });

  it("computes proportional boxes per page", () => {
    const pages = [[item("mail me at ada@pipr.app now", 100, 700, 220, 12)]];
    const boxes = matchBoxes(pages, all);
    const emailBox = boxes.find((box) => box.y === 700 - 12 * 0.88);
    expect(emailBox).toBeDefined();
    if (!emailBox) return;
    expect(emailBox.page).toBe(0);
    expect(emailBox.x).toBeGreaterThan(100);
    expect(emailBox.width).toBeGreaterThan(30);
    expect(emailBox.height).toBeCloseTo(12 * (0.88 + 0.28), 5);
  });

  it("counts across pages", () => {
    const pages = [[item("ada@pipr.app")], [item("call 9876543210")]];
    expect(countMatches(pages, all)).toBe(2);
  });

  it("parses tool params", () => {
    const options = redactParams({
      email: true,
      phone: false,
      card: true,
      words: "Acme\n  Globex \n",
      regex: " SSN-\\d+ ",
    });
    expect(options).toEqual({
      email: true,
      phone: false,
      card: true,
      numbers: false,
      urls: false,
      words: ["Acme", "Globex"],
      regex: "SSN-\\d+",
      wholeLine: false,
    });
  });
});
