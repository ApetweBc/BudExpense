import Papa from "papaparse";
import { isValid, format, parseISO } from "date-fns";
import { makeFingerprint, parseAmountCents } from "./money";

export type ColumnMapping = {
  date: string;
  description: string;
  merchant?: string;
  amount?: string;
  debit?: string;
  credit?: string;
  category?: string;
  externalId?: string;
};

export type DateStyle = "auto" | "yyyy-mm-dd" | "mm/dd/yyyy" | "dd/mm/yyyy";

export type CsvDraft = {
  rowNumber: number;
  occurredOn: string;
  amountCents: number;
  description: string;
  merchant: string | null;
  externalId: string | null;
  categoryName: string | null;
  fingerprint: string;
  error: string | null;
};

export function parseCsvText(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const result = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter(Boolean);
  const rows = result.data
    .map((row) => {
      const clean: Record<string, string> = {};
      for (const h of headers) clean[h] = String(row[h] ?? "").trim();
      return clean;
    })
    .filter((row) => Object.values(row).some((v) => v.length > 0));
  return { headers, rows };
}

export function guessMapping(headers: string[]): ColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase()))) ?? "";

  return {
    date: find([/^date$/, /transaction date/, /posting date/, /posted/, /^time$/]),
    description: find([/description/, /memo/, /details/, /narrative/, /payee/, /^name$/]),
    merchant: find([/merchant/, /payee/, /vendor/]),
    amount: find([/^amount$/, /value/, /sum/]),
    debit: find([/debit/, /withdrawal/, /money out/, /^out$/]),
    credit: find([/credit/, /deposit/, /money in/, /^in$/]),
    category: find([/category/, /type/]),
    externalId: find([/transaction id/, /^id$/, /reference/, /unique id/]),
  };
}

export function parseDateCell(raw: string, style: DateStyle = "auto"): string | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO date or ISO datetime
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s)) {
    const d = parseISO(s.slice(0, 10).replace(/\//g, "-"));
    return isValid(d) ? format(d, "yyyy-MM-dd") : null;
  }

  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;

    let day: number;
    let month: number;
    if (style === "dd/mm/yyyy" || (style === "auto" && first > 12 && second <= 12)) {
      day = first;
      month = second;
    } else if (style === "mm/dd/yyyy" || (style === "auto" && first <= 12 && second > 12)) {
      month = first;
      day = second;
    } else {
      month = first;
      day = second;
    }

    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return null;
    }
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const parsed = new Date(s);
  return isValid(parsed) ? format(parsed, "yyyy-MM-dd") : null;
}

export function csvRowsToDrafts(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  options: { dateStyle?: DateStyle } = {},
): CsvDraft[] {
  const dateStyle = options.dateStyle ?? "auto";
  return rows.map((row, idx) => {
    const rowNumber = idx + 2; // 1-based + header line
    const occurredOn = mapping.date ? parseDateCell(row[mapping.date] ?? "", dateStyle) : null;
    const desc = mapping.description ? (row[mapping.description] ?? "").trim() : "";
    const merchant = mapping.merchant ? (row[mapping.merchant] ?? "").trim() : "";
    const description = desc || merchant || "Imported transaction";

    let amountCents: number | null = null;
    const amountRaw = mapping.amount ? row[mapping.amount] : undefined;
    if (amountRaw !== undefined && amountRaw !== "") {
      amountCents = parseAmountCents(amountRaw);
    } else if (mapping.debit || mapping.credit) {
      const debit = mapping.debit ? parseAmountCents(row[mapping.debit] ?? "") : 0;
      const credit = mapping.credit ? parseAmountCents(row[mapping.credit] ?? "") : 0;
      if (debit || credit) {
        // Debits are expenses (positive), credits are refunds/income (negative).
        amountCents = (debit ?? 0) - Math.abs(credit ?? 0);
      }
    }

    let error: string | null = null;
    if (!occurredOn) error = "Invalid or missing date";
    else if (amountCents === null || amountCents === 0) error = "Invalid or zero amount";

    const externalId = mapping.externalId ? (row[mapping.externalId] ?? "").trim() : "";

    return {
      rowNumber,
      occurredOn: occurredOn ?? "",
      amountCents: amountCents ?? 0,
      description,
      merchant: merchant || null,
      externalId: externalId || null,
      categoryName: mapping.category ? (row[mapping.category] ?? "").trim() || null : null,
      fingerprint: makeFingerprint({
        occurredOn: occurredOn ?? "",
        amountCents: amountCents ?? 0,
        description,
        externalId: externalId || null,
      }),
      error,
    };
  });
}
