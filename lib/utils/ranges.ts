/**
 * 1-based page range parser.
 *
 * Supported syntax: "1-3, 5, 8-", "5-1" (descending), "last", negative
 * indexes ("-1" = last page), and an empty string (all pages unless
 * `allowEmptyAll` is false).
 */
export function parseRanges(
  input: string | number | null | undefined,
  total: number,
  { allowEmptyAll = true }: { allowEmptyAll?: boolean } = {}
): number[] {
  const source = String(input ?? "").trim().toLowerCase();
  if (!source) {
    return allowEmptyAll
      ? Array.from({ length: total }, (_, i) => i)
      : [];
  }

  const pageNumber = (raw: string): number => {
    const value = raw.trim();
    if (value === "last" || value === "end") return total;
    const n = Number.parseInt(value, 10);
    if (Number.isNaN(n)) throw new Error(`Bad page number "${value}"`);
    return n < 0 ? total + n + 1 : n;
  };

  const pages: number[] = [];
  const parts = source
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes("-") && !/^-\d+$/.test(part)) {
      const [rawA, rawB] = part.split("-");
      const a = rawA.trim() ? pageNumber(rawA) : 1;
      const b = rawB?.trim() ? pageNumber(rawB) : total;
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) pages.push(p);
    } else {
      pages.push(pageNumber(part));
    }
  }

  for (const page of pages) {
    if (page < 1 || page > total) {
      throw new Error(
        `Page ${page} is out of range (document has ${total} page${
          total === 1 ? "" : "s"
        })`
      );
    }
  }

  return pages.map((page) => page - 1);
}

/** Compress zero-based page indexes into a human-readable range string. */
export function indicesToRanges(indices: number[]): string {
  const sorted = [...new Set(indices.filter((n) => Number.isInteger(n) && n >= 0))].sort(
    (a, b) => a - b
  );
  if (!sorted.length) return "";
  const parts: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  const flush = () => {
    if (start === previous) parts.push(String(start + 1));
    else if (previous - start === 1) parts.push(`${start + 1}, ${previous + 1}`);
    else parts.push(`${start + 1}-${previous + 1}`);
  };
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === previous + 1) {
      previous = current;
      continue;
    }
    flush();
    start = current;
    previous = current;
  }
  flush();
  return parts.join(", ");
}

/** Zero-based indices for odd pages (1-based page numbers are odd). */
export function oddPageIndices(total: number): number[] {
  return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 0);
}

/** Zero-based indices for even pages (1-based page numbers are even). */
export function evenPageIndices(total: number): number[] {
  return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 1);
}
