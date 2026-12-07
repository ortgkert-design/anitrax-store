function stripWrappingQuotes(value: string) {
  return value.trim().replace(/^['"]|['"]$/g, "").trim();
}

export function normalizeSupabaseUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = stripWrappingQuotes(value);
  if (!normalized) return undefined;
  if (/^https?:\/\//i.test(normalized)) return normalized.replace(/\/+$/, "");
  if (/^[a-z0-9.-]+(?:\/.*)?$/i.test(normalized)) return `https://${normalized}`.replace(/\/+$/, "");
  return normalized;
}

export function normalizeSupabaseKey(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = stripWrappingQuotes(value);
  return normalized || undefined;
}
