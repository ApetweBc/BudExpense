import { describe, expect, it } from "vitest";
import { csvRowsToDrafts, guessMapping, parseCsvText, parseDateCell } from "./csv";
import { makeFingerprint, parseAmountCents } from "./money";

describe("parseAmountCents", () => {
  it("handles currency symbols, commas, parentheses, and negatives", () => {
    expect(parseAmountCents("$1,234.56")).toBe(123456);
    expect(parseAmountCents("(45.20)")).toBe(-4520);
    expect(parseAmountCents("-12.30")).toBe(-1230);
    expect(parseAmountCents("1.234,56")).toBe(123456);
    expect(parseAmountCents("")).toBeNull();
  });
});

describe("parseDateCell", () => {
  it("handles ISO and common regional date formats", () => {
    expect(parseDateCell("2026-03-09")).toBe("2026-03-09");
    expect(parseDateCell("03/09/2026", "mm/dd/yyyy")).toBe("2026-03-09");
    expect(parseDateCell("09/03/2026", "dd/mm/yyyy")).toBe("2026-03-09");
    expect(parseDateCell("13/03/2026", "auto")).toBe("2026-03-13");
    expect(parseDateCell("not a date")).toBeNull();
  });
});

describe("CSV import pipeline", () => {
  const csv = [
    "Transaction Date,Description,Debit,Credit,Reference",
    "01/15/2026,Whole Foods,84.50,,TX1",
    "01/16/2026,Paycheck,,2500.00,TX2",
    "bad date,Coffee,5.00,,TX3",
  ].join("\n");

  it("parses headers, guesses mapping, and creates drafts", () => {
    const { headers, rows } = parseCsvText(csv);
    expect(headers).toContain("Transaction Date");
    const mapping = guessMapping(headers);
    expect(mapping.date).toBe("Transaction Date");
    expect(mapping.debit).toBe("Debit");
    expect(mapping.credit).toBe("Credit");

    const drafts = csvRowsToDrafts(rows, mapping, { dateStyle: "mm/dd/yyyy" });
    expect(drafts).toHaveLength(3);
    expect(drafts[0]).toMatchObject({ occurredOn: "2026-01-15", amountCents: 8450, error: null });
    expect(drafts[1]).toMatchObject({ occurredOn: "2026-01-16", amountCents: -250000, error: null });
    expect(drafts[2].error).toBe("Invalid or missing date");
  });

  it("produces stable fingerprints for deduplication", () => {
    const a = makeFingerprint({ occurredOn: "2026-01-15", amountCents: 8450, description: "  WHOLE FOODS! " });
    const b = makeFingerprint({ occurredOn: "2026-01-15", amountCents: 8450, description: "whole foods" });
    expect(a).toBe(b);
    expect(makeFingerprint({ occurredOn: "2026-01-15", amountCents: 8450, description: "x", externalId: "TX1" })).toBe("ext:tx1");
  });
});
