function stripWrappingQuotes(value: string) {
  return value.trim().replace(/^['"]|['"]$/g, "").trim();
}

export function normalizeSupabaseUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = stripWrappingQuotes(value);
  if (!normalized) return undefined;
  const candidate = /^https?:\/\//i.test(normalized)
    ? normalized
    : /^[a-z0-9.-]+(?:\/.*)?$/i.test(normalized)
      ? `https://${normalized}`
      : undefined;
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return undefined;
  }
}

export function normalizeSupabaseKey(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = stripWrappingQuotes(value);
  return normalized || undefined;
}
