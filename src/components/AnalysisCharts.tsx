"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, EmptyState } from "./ui";
import { formatMoney } from "@/lib/money";
import type { AnalysisData } from "@/services/queries";

const AXIS = { fontSize: 11, fill: "#64748b" };

export function AnalysisCharts({ data, currency }: { data: AnalysisData; currency: string }) {
  const fmt = (v: number) => formatMoney(v, currency, true);
  const biggestCategory = data.byCategory[0];
  const topWeekday = [...data.byWeekday].sort((a, b) => b.cents - a.cents)[0];
  const sharedTotal = data.byPerson.reduce((s, p) => s + p.sharedCents, 0);
  const personalTotal = data.byPerson.reduce((s, p) => s + p.personalCents, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total spent</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatMoney(data.totalSpentCents, currency)}</p>
          <p className="mt-1 text-xs text-slate-500">{data.transactionCount} transactions</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Income / refunds</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{formatMoney(data.totalIncomeCents, currency)}</p>
          <p className="mt-1 text-xs text-slate-500">Credits recorded in this range</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shared bills</p>
          <p className="mt-2 text-2xl font-bold text-sky-700">{formatMoney(sharedTotal, currency)}</p>
          <p className="mt-1 text-xs text-slate-500">{data.totalSpentCents > 0 ? Math.round((sharedTotal / data.totalSpentCents) * 100) : 0}% of spending</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Personal spending</p>
          <p className="mt-2 text-2xl font-bold text-brand-700">{formatMoney(personalTotal, currency)}</p>
          <p className="mt-1 text-xs text-slate-500">Across both household members</p>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-bold text-slate-900">What stands out</h2>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
          {biggestCategory && (
            <li>• Your largest category is <strong>{biggestCategory.name}</strong> at {formatMoney(biggestCategory.cents, currency)} ({data.totalSpentCents ? Math.round((biggestCategory.cents / data.totalSpentCents) * 100) : 0}% of spending).</li>
          )}
          {topWeekday && topWeekday.cents > 0 && (
            <li>• <strong>{topWeekday.label}</strong> is your biggest spending day of the week ({formatMoney(topWeekday.cents, currency)} across this range).</li>
          )}
          {data.uncategorizedCents > 0 && (
            <li>• {formatMoney(data.uncategorizedCents, currency)} is still uncategorized — tag those in Transactions for sharper reports.</li>
          )}
          {data.totalSpentCents === 0 && <li>• Add some expenses to unlock your spending insights.</li>}
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">Spending over time</h2>
          {data.byPeriod.length === 0 ? (
            <EmptyState title="No data yet" description="Spending shows up here as soon as you log or import entries." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.byPeriod} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={AXIS} tickLine={false} />
                  <YAxis tickFormatter={fmt} tick={AXIS} tickLine={false} width={58} />
                  <Tooltip formatter={(value) => fmt(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="spent" name="Spent" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">By category</h2>
          {data.byCategory.length === 0 ? (
            <EmptyState title="No categories yet" description="Categories appear once you add expenses." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.byCategory}
                    dataKey="cents"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {data.byCategory.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => fmt(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">You vs your spouse</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byPerson} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={AXIS} tickLine={false} />
                <YAxis tickFormatter={fmt} tick={AXIS} tickLine={false} width={58} />
                <Tooltip formatter={(value) => fmt(Number(value))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="personalCents" name="Personal" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="sharedCents" name="Shared (household)" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">Spending by weekday</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byWeekday} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} />
                <YAxis tickFormatter={fmt} tick={AXIS} tickLine={false} width={58} />
                <Tooltip formatter={(value) => fmt(Number(value))} />
                <Bar dataKey="cents" name="Spent" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-base font-bold text-slate-900">Top merchants</h2>
        {data.topMerchants.length === 0 ? (
          <EmptyState title="No merchants yet" description="Import a bank CSV or add merchant names to see your top places." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.topMerchants.map((m) => (
              <div key={m.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm">
                <span className="truncate font-medium text-slate-800">{m.name}</span>
                <span className="ml-3 shrink-0 text-slate-600">
                  {formatMoney(m.cents, currency)} <span className="text-xs text-slate-400">({m.count})</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
