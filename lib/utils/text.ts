export function baseName(name: string): string {
  return name.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
}

export function extension(name: string): string {
  const match = name.match(/\.[^.\\/]+$/);
  return match ? match[0] : "";
}

export function ensureExtension(name: string, ext: string): string {
  const normalized = ext.startsWith(".") ? ext : `.${ext}`;
  return name.toLowerCase().endsWith(normalized.toLowerCase())
    ? name
    : `${name}${normalized}`;
}

export function sanitizeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
