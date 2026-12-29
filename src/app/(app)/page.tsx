import Link from "next/link";
import { format } from "date-fns";
import { AlertCircle, ArrowRight, CalendarClock, Info, Receipt } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { todayISO } from "@/lib/cycles";
import { formatMoney } from "@/lib/money";
import { getBudgetSummaries, getHouseholdBasics, getTransactions, suggestAlerts } from "@/services/queries";
import { Badge, Card, EmptyState, PageHeader, cn } from "@/components/ui";
import { BudgetCard } from "@/components/BudgetCard";
import { QuickAdd } from "@/components/QuickAdd";

export default async function DashboardPage() {
  const ctx = await requireAuth();
  const today = todayISO(ctx.household.timezone);
  const [summaries, basics, recent] = await Promise.all([
    getBudgetSummaries(ctx, today),
    getHouseholdBasics(ctx),
    getTransactions(ctx, { limit: 8 }),
  ]);
  const catById = new Map(basics.categoryList.map((c) => [c.id, c]));
  const memberById = new Map(basics.members.map((m) => [m.id, m]));
  const alerts = suggestAlerts(summaries, basics.billList, ctx.household.currency, ctx.household.timezone);
  const householdSpent = summaries.reduce((s, b) => s + b.health.spentCents, 0);
  const householdLimit = summaries.reduce((s, b) => s + b.health.limitCents, 0);
  const householdRemaining = householdLimit - householdSpent;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hi ${ctx.user.name.split(" ")[0]} 👋`}
        subtitle={`${format(new Date(), "EEEE, MMMM d, yyyy")} · ${ctx.household.name}`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Spent this cycle</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatMoney(householdSpent, ctx.household.currency)}</p>
          <p className="mt-1 text-xs text-slate-500">Across all personal + shared budgets</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Combined remaining</p>
          <p className={cn("mt-2 text-2xl font-bold", householdRemaining < 0 ? "text-rose-600" : "text-emerald-700")}>
            {formatMoney(Math.abs(householdRemaining), ctx.household.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{householdRemaining < 0 ? "Over combined limits" : "Left to spend this cycle"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Logged by both of you</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{recent.length}+</p>
          <p className="mt-1 text-xs text-slate-500">Every input has a timestamp & audit trail</p>
        </Card>
      </div>

      <QuickAdd
        categories={basics.categoryList}
        members={basics.members}
        defaultOwnerId={ctx.user.id}
        currency={ctx.household.currency}
        timezone={ctx.household.timezone}
      />

      {alerts.length > 0 && (
        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <AlertCircle className="h-4 w-4 text-amber-500" /> Heads up
          </p>
          <div className="space-y-1.5">
            {alerts.map((a, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                {a.level === "info" ? (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                ) : (
                  <AlertCircle className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", a.level === "over" ? "text-rose-500" : "text-amber-500")} />
                )}
                <span>{a.text}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Your budgets</h2>
          <Link href="/budgets" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
            Manage budgets <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {summaries.map((s) => (
            <BudgetCard key={s.id} summary={s} currency={ctx.household.currency} />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Receipt className="h-4 w-4 text-brand-600" /> Recent entries
            </h2>
            <Link href="/transactions" className="text-xs font-semibold text-brand-600">View all →</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No entries yet" description="Add your first expense above — it only takes a few seconds." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((t) => {
                const cat = t.categoryId ? catById.get(t.categoryId) : null;
                const owner = t.ownerUserId ? memberById.get(t.ownerUserId) : null;
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{t.description}</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(`${t.occurredOn}T12:00:00`), "MMM d")} · {cat?.name ?? "Uncategorized"} · {t.scope === "shared" ? "Shared" : owner?.name}
                      </p>
                    </div>
                    <span className={cn("shrink-0 text-sm font-semibold", t.amountCents < 0 ? "text-emerald-700" : "text-slate-900")}>
                      {t.amountCents < 0 ? "+" : "-"}{formatMoney(Math.abs(t.amountCents), ctx.household.currency)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 text-brand-600" /> Upcoming bills
            </h2>
            <Link href="/bills" className="text-xs font-semibold text-brand-600">Manage →</Link>
          </div>
          {basics.billList.length === 0 ? (
            <EmptyState
              title="No recurring bills tracked"
              description="Add rent, utilities, or subscriptions so nothing sneaks up on you."
              action={<Link href="/bills" className="text-sm font-semibold text-brand-600">Add a bill →</Link>}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {basics.billList.slice(0, 6).map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{b.name}</p>
                    <p className="text-xs text-slate-500">Due on day {b.dueDay} of each month</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-slate-900">{formatMoney(b.amountCents, ctx.household.currency)}</span>
                    <Badge tone={b.ownerUserId ? "slate" : "sky"} className="ml-2">
                      {b.ownerUserId ? "Personal" : "Shared"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
