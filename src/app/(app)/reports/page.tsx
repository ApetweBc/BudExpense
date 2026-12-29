import { format } from "date-fns";
import { Download } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { cycleLabel, cycleRangeLabel, todayISO } from "@/lib/cycles";
import { formatMoney } from "@/lib/money";
import { getAnalysisData, getBudgetSummaries, getTransactions } from "@/services/queries";
import { Badge, Card, Input, LinkButton, PageHeader, cn } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const ctx = await requireAuth();
  const today = todayISO(ctx.household.timezone);
  const { from = format(subDaysLocal(today, 30), "yyyy-MM-dd"), to = today } = await searchParams;
  const [summaries, analysis, txs] = await Promise.all([
    getBudgetSummaries(ctx, today),
    getAnalysisData(ctx, from, to, "month"),
    getTransactions(ctx, { from, to }),
  ]);
  const currency = ctx.household.currency;
  const sharedTxs = txs.filter((t) => t.scope === "shared" && t.amountCents > 0);
  const sharedTotal = sharedTxs.reduce((s, t) => s + t.amountCents, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle={`${ctx.household.name} · generated ${format(new Date(), "MMM d, yyyy 'at' h:mm a")}`}
        action={
          <div className="no-print flex flex-wrap gap-2">
            <LinkButton href={`/api/reports/export?from=${from}&to=${to}`} variant="secondary">
              <Download className="h-4 w-4" /> Export CSV
            </LinkButton>
            <PrintButton />
          </div>
        }
      />

      <Card className="no-print p-4">
        <form method="get" className="grid items-end gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="text-sm font-medium text-slate-700">From</span>
            <Input name="from" type="date" defaultValue={from} required />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium text-slate-700">To</span>
            <Input name="to" type="date" defaultValue={to} required />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Update report
          </button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-lg font-bold text-slate-900">Budget cycle summary</h2>
        <p className="mb-4 text-xs text-slate-500">Where each of you and the household stand in the current cycle.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Budget</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3 text-right">Spent</th>
                <th className="px-4 py-3 text-right">Limit</th>
                <th className="px-4 py-3 text-right">Remaining</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaries.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{cycleLabel(s.cycle)}</td>
                  <td className="px-4 py-3 text-slate-600">{cycleRangeLabel(s.bounds)}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(s.health.spentCents, currency)}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(s.health.limitCents, currency)}</td>
                  <td className={cn("px-4 py-3 text-right font-semibold", s.health.remainingCents < 0 ? "text-rose-600" : "text-emerald-700")}>
                    {s.health.remainingCents < 0 ? "-" : ""}{formatMoney(Math.abs(s.health.remainingCents), currency)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={s.health.status === "over" ? "rose" : s.health.status === "warning" ? "amber" : "emerald"}>
                      {s.health.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-lg font-bold text-slate-900">Custom range category breakdown</h2>
          <p className="mb-3 text-xs text-slate-500">{format(new Date(`${from}T12:00:00`), "MMM d, yyyy")} – {format(new Date(`${to}T12:00:00`), "MMM d, yyyy")}</p>
          <div className="space-y-2">
            {analysis.byCategory.length === 0 && <p className="text-sm text-slate-500">No spending in this range.</p>}
            {analysis.byCategory.map((c) => (
              <div key={c.name} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="text-slate-800">{c.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {analysis.totalSpentCents ? Math.round((c.cents / analysis.totalSpentCents) * 100) : 0}%
                  </span>
                  <span className="font-semibold text-slate-900">{formatMoney(c.cents, currency)}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-lg font-bold text-slate-900">Shared bills report</h2>
          <p className="mb-3 text-xs text-slate-500">All household expenses in this range: {formatMoney(sharedTotal, currency)} across {sharedTxs.length} entries.</p>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {sharedTxs.length === 0 && <p className="text-sm text-slate-500">No shared expenses in this range.</p>}
            {sharedTxs.map((t) => (
              <div key={t.id} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{t.description}</p>
                  <p className="text-xs text-slate-500">{t.occurredOn}</p>
                </div>
                <span className="font-semibold text-slate-900">{formatMoney(t.amountCents, currency)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Personal spending by person</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Person</th>
                <th className="px-4 py-3 text-right">Personal spending</th>
                <th className="px-4 py-3 text-right">Shared pool contribution*</th>
                <th className="px-4 py-3 text-right">Combined view</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analysis.byPerson.map((p) => (
                <tr key={p.name}>
                  <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(p.personalCents, currency)}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{formatMoney(Math.round(p.sharedCents / Math.max(1, analysis.byPerson.length)), currency)}</td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatMoney(p.personalCents + Math.round(p.sharedCents / Math.max(1, analysis.byPerson.length)), currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          *Shared bills are split evenly here for reporting only. Your actual transactions keep their original person/scope attribution.
        </p>
      </Card>
    </div>
  );
}

function subDaysLocal(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - days);
  return d;
}
