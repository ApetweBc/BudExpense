import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getHouseholdBasics, getTransactions } from "@/services/queries";

function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return new NextResponse("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;

  const [txs, basics] = await Promise.all([
    getTransactions(ctx, { from, to, limit: 100000 }),
    getHouseholdBasics(ctx),
  ]);
  const catName = new Map(basics.categoryList.map((c) => [c.id, c.name]));
  const memberName = new Map(basics.members.map((m) => [m.id, m.name]));

  const header = [
    "Transaction ID",
    "Date",
    "Description",
    "Merchant",
    "Category",
    "Scope",
    "Person",
    "Amount",
    "Type",
    "Source",
    "Note",
    "Entered At (UTC)",
    "Entered By",
    "Updated At (UTC)",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const t of txs) {
    lines.push(
      [
        t.id,
        t.occurredOn,
        t.description,
        t.merchant,
        t.categoryId ? (catName.get(t.categoryId) ?? "Uncategorized") : "Uncategorized",
        t.scope,
        t.ownerUserId ? (memberName.get(t.ownerUserId) ?? "") : "Shared",
        (Math.abs(t.amountCents) / 100).toFixed(2),
        t.amountCents < 0 ? "Income" : "Expense",
        t.source,
        t.note,
        t.createdAt.toISOString(),
        t.createdBy ? (memberName.get(t.createdBy) ?? "") : "System",
        t.updatedAt.toISOString(),
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const csv = "\uFEFF" + lines.join("\r\n");
  const fileName = `budexpense-report-${from ?? "all"}-to-${to ?? "today"}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
