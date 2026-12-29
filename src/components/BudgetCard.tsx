import Link from "next/link";
import { AlertTriangle, CheckCircle2, TrendingDown, Users, User } from "lucide-react";
import { Badge, Card, cn } from "./ui";
import { cycleLabel, cycleRangeLabel } from "@/lib/cycles";
import type { BudgetSummary } from "@/services/queries";
import { formatMoney } from "@/lib/money";

export function BudgetCard({
  summary,
  currency,
  showLink = true,
}: {
  summary: BudgetSummary;
  currency: string;
  showLink?: boolean;
}) {
  const h = summary.health;
  const pct = Math.min(100, Math.max(0, h.usedPct));
  const statusTone = {
    over: "rose",
    warning: "amber",
    ontrack: "indigo",
    ahead: "emerald",
  } as const;
  const tone = statusTone[h.status];
  const StatusIcon = {
    over: AlertTriangle,
    warning: AlertTriangle,
    ontrack: TrendingDown,
    ahead: CheckCircle2,
  }[h.status];
  const barColor: string = {
    over: "bg-rose-500",
    warning: "bg-amber-500",
    ontrack: "bg-brand-500",
    ahead: "bg-emerald-500",
  }[h.status];

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            {summary.scope === "shared" ? <Users className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
            <span className="uppercase tracking-wide">
              {summary.scope === "shared" ? "Shared bills" : `${summary.ownerName ?? "Personal"} · personal`}
            </span>
          </div>
          <h3 className="mt-1 truncate text-lg font-bold text-slate-900">{summary.name}</h3>
          <p className="text-xs text-slate-500">
            {cycleLabel(summary.cycle)} cycle · {cycleRangeLabel(summary.bounds)}
          </p>
        </div>
        <Badge tone={tone}>
          <StatusIcon className="mr-1 h-3 w-3" />
          {h.status === "over" ? "Over" : h.status === "warning" ? "Watch" : h.status === "ahead" ? "Ahead" : "On track"}
        </Badge>
      </div>

      <div className="mt-5 flex items-baseline justify-between">
        <div>
          <span className="text-2xl font-bold text-slate-900">{formatMoney(h.spentCents, currency)}</span>
          <span className="ml-1 text-sm text-slate-500">of {formatMoney(h.limitCents, currency)}</span>
        </div>
        <span className={cn("text-sm font-semibold", h.remainingCents < 0 ? "text-rose-600" : "text-slate-700")}>
          {h.remainingCents < 0 ? "-" : ""}{formatMoney(Math.abs(h.remainingCents), currency)} left
        </span>
      </div>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(h.usedPct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
        <span>{Math.round(h.usedPct)}% used</span>
        <span>{summary.bounds.remainingDays + 1} day(s) left in cycle</span>
      </div>

      <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
        <p className="text-xs font-semibold text-slate-900">
          Safe to spend today:{" "}
          <span className={h.safeTodayCents === 0 && h.remainingCents < 0 ? "text-rose-600" : "text-emerald-700"}>
            {formatMoney(h.safeTodayCents, currency)}
          </span>
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{h.message}</p>
      </div>

      {showLink && (
        <Link href="/budgets" className="mt-3 inline-block text-xs font-semibold text-brand-600 hover:text-brand-700">
          Adjust budget →
        </Link>
      )}
    </Card>
  );
}
