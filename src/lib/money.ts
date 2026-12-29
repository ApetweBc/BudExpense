export function toCents(value: number | string): number {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function formatMoney(cents: number, currency = "USD", compact = false): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : 2,
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** Parses real-world CSV amount strings: "$1,234.56", "(45.20)", "-45.20", "1.234,56". */
export function parseAmountCents(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/[^0-9.,-]/g, "");
  if (!s) return null;
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  }
  // Decide which separator is the decimal one.
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    const after = s.length - lastComma - 1;
    if (after === 3 && s.split(",").length > 2) {
      s = s.replace(/,/g, "");
    } else {
      s = s.replace(",", ".");
    }
  } else {
    s = s.replace(/,/g, "");
  }
  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return Math.round((negative ? -num : num) * 100);
}

/** Returns a normalized description for deduplication. */
export function normalizeDescription(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function makeFingerprint(input: {
  occurredOn: string;
  amountCents: number;
  description: string;
  externalId?: string | null;
}): string {
  if (input.externalId) return `ext:${input.externalId.trim().toLowerCase()}`;
  return [
    input.occurredOn,
    input.amountCents,
    normalizeDescription(input.description),
  ].join("|");
}
