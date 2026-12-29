import { and, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  auditEvents,
  budgetCategories,
  budgets,
  categories,
  categoryRules,
  importBatches,
  recurringBills,
  transactions,
  users,
} from "@/db/schema";
import { computeBudgetHealth, getCycleBounds, todayISO, type BudgetHealth, type CycleBounds } from "@/lib/cycles";
import type { AuthContext } from "@/lib/auth";
import { format, parseISO } from "date-fns";
import { formatMoney } from "@/lib/money";

export async function getHouseholdBasics(ctx: AuthContext) {
  const [members, categoryList, ruleList, billList] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarColor: users.avatarColor,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.householdId, ctx.household.id)),
    db
      .select()
      .from(categories)
      .where(eq(categories.householdId, ctx.household.id))
      .orderBy(categories.sortOrder, categories.name),
    db
      .select()
      .from(categoryRules)
      .where(eq(categoryRules.householdId, ctx.household.id)),
    db
      .select()
      .from(recurringBills)
      .where(eq(recurringBills.householdId, ctx.household.id))
      .orderBy(recurringBills.dueDay, recurringBills.name),
  ]);
  return { members, categoryList, ruleList, billList };
}

export async function getTransactions(ctx: AuthContext, options?: { limit?: number; from?: string; to?: string }) {
  const conditions = [eq(transactions.householdId, ctx.household.id)];
  if (options?.from) conditions.push(gte(transactions.occurredOn, options.from));
  if (options?.to) conditions.push(lte(transactions.occurredOn, options.to));
  return db
    .select()
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
    .limit(options?.limit ?? 1000);
}

export type BudgetSummary = {
  id: string;
  name: string;
  scope: "personal" | "shared";
  ownerUserId: string | null;
  ownerName: string | null;
  cycle: "weekly" | "biweekly" | "monthly";
  anchorDate: string;
  rollover: boolean;
  bounds: CycleBounds;
  health: BudgetHealth;
  categoryLimits: { categoryId: string; limitCents: number; spentCents: number }[];
};

export async function getBudgetSummaries(
  ctx: AuthContext,
  referenceDate?: string,
): Promise<BudgetSummary[]> {
  const ref = referenceDate ?? todayISO(ctx.household.timezone);
  const [rows, limits, txs, members] = await Promise.all([
    db.select().from(budgets).where(eq(budgets.householdId, ctx.household.id)),
    db.select().from(budgetCategories),
    getTransactions(ctx),
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.householdId, ctx.household.id)),
  ]);
  const budgetIds = new Set(rows.map((r) => r.id));
  const memberName = new Map(members.map((m) => [m.id, m.name]));

  return rows
    .filter((b) => b.isActive)
    .map((b) => {
      const bounds = getCycleBounds(b.cycle, b.anchorDate, ref);
      const inCycle = txs.filter((t) => {
        if (t.occurredOn < bounds.start || t.occurredOn > bounds.end) return false;
        if (t.amountCents <= 0) return false; // income/refunds don't consume budget
        if (b.scope === "personal") return t.scope === "personal" && t.ownerUserId === b.ownerUserId;
        return t.scope === "shared";
      });
      const spentCents = inCycle.reduce((sum, t) => sum + t.amountCents, 0);
      const catLimits = limits
        .filter((l) => budgetIds.has(l.budgetId) && l.budgetId === b.id)
        .map((l) => ({
          categoryId: l.categoryId,
          limitCents: l.limitCents,
          spentCents: inCycle
            .filter((t) => t.categoryId === l.categoryId)
            .reduce((sum, t) => sum + t.amountCents, 0),
        }));
      return {
        id: b.id,
        name: b.name,
        scope: b.scope,
        ownerUserId: b.ownerUserId,
        ownerName: b.ownerUserId ? (memberName.get(b.ownerUserId) ?? null) : null,
        cycle: b.cycle,
        anchorDate: b.anchorDate,
        rollover: b.rollover,
        bounds,
        health: computeBudgetHealth(
          b.totalLimitCents,
          spentCents,
          bounds,
          0,
          ctx.household.currency,
        ),
        categoryLimits: catLimits,
      };
    })
    .sort((a, b) => (a.scope === "shared" ? -1 : 1) - (b.scope === "shared" ? -1 : 1));
}

export async function getActivity(ctx: AuthContext, options?: { limit?: number; actorId?: string }) {
  const conditions = [eq(auditEvents.householdId, ctx.household.id)];
  if (options?.actorId) conditions.push(eq(auditEvents.actorUserId, options.actorId));
  const [events, actors] = await Promise.all([
    db
      .select()
      .from(auditEvents)
      .where(and(...conditions))
      .orderBy(desc(auditEvents.occurredAt))
      .limit(options?.limit ?? 200),
    db
      .select({ id: users.id, name: users.name, avatarColor: users.avatarColor })
      .from(users)
      .where(eq(users.householdId, ctx.household.id)),
  ]);
  const actorMap = new Map(actors.map((a) => [a.id, a]));
  return events.map((e) => ({
    ...e,
    actor: e.actorUserId ? (actorMap.get(e.actorUserId) ?? null) : null,
  }));
}

export async function getImportBatches(ctx: AuthContext) {
  return db
    .select()
    .from(importBatches)
    .where(eq(importBatches.householdId, ctx.household.id))
    .orderBy(desc(importBatches.startedAt))
    .limit(50);
}

export type AnalysisData = {
  from: string;
  to: string;
  totalSpentCents: number;
  totalIncomeCents: number;
  transactionCount: number;
  byCategory: { name: string; color: string; cents: number }[];
  byPerson: { name: string; color: string; personalCents: number; sharedCents: number }[];
  byPeriod: { label: string; spent: number; income: number }[];
  byWeekday: { label: string; cents: number }[];
  topMerchants: { name: string; cents: number; count: number }[];
  uncategorizedCents: number;
};

export async function getAnalysisData(
  ctx: AuthContext,
  from: string,
  to: string,
  groupBy: "day" | "week" | "month" = "week",
): Promise<AnalysisData> {
  const [txs, categoryList, members] = await Promise.all([
    getTransactions(ctx, { from, to, limit: 10000 }),
    db.select().from(categories).where(eq(categories.householdId, ctx.household.id)),
    db.select().from(users).where(eq(users.householdId, ctx.household.id)),
  ]);
  const catById = new Map(categoryList.map((c) => [c.id, c]));
  const memberById = new Map(members.map((m) => [m.id, m]));
  const spent = txs.filter((t) => t.amountCents > 0);

  const byCategoryMap = new Map<string, number>();
  const byMerchantMap = new Map<string, { cents: number; count: number }>();
  const byWeekday = Array.from({ length: 7 }, (_, i) => ({
    label: format(new Date(2024, 0, 7 + i), "EEE"),
    cents: 0,
  }));
  const byPeriodMap = new Map<string, { spent: number; income: number }>();

  for (const t of spent) {
    const cat = t.categoryId ? catById.get(t.categoryId) : null;
    const catName = cat?.name ?? "Uncategorized";
    byCategoryMap.set(catName, (byCategoryMap.get(catName) ?? 0) + t.amountCents);

    const merchant = (t.merchant || t.description).trim();
    const m = byMerchantMap.get(merchant) ?? { cents: 0, count: 0 };
    m.cents += t.amountCents;
    m.count += 1;
    byMerchantMap.set(merchant, m);

    byWeekday[parseISO(t.occurredOn).getDay()].cents += t.amountCents;

    const d = parseISO(t.occurredOn);
    const key =
      groupBy === "month"
        ? format(d, "MMM yyyy")
        : groupBy === "day"
          ? format(d, "MMM d")
          : format(d, "yyyy-'W'II");
    const p = byPeriodMap.get(key) ?? { spent: 0, income: 0 };
    p.spent += t.amountCents;
    byPeriodMap.set(key, p);
  }
  for (const t of txs.filter((t) => t.amountCents < 0)) {
    const d = parseISO(t.occurredOn);
    const key =
      groupBy === "month"
        ? format(d, "MMM yyyy")
        : groupBy === "day"
          ? format(d, "MMM d")
          : format(d, "yyyy-'W'II");
    const p = byPeriodMap.get(key) ?? { spent: 0, income: 0 };
    p.income += Math.abs(t.amountCents);
    byPeriodMap.set(key, p);
  }

  return {
    from,
    to,
    totalSpentCents: spent.reduce((s, t) => s + t.amountCents, 0),
    totalIncomeCents: txs
      .filter((t) => t.amountCents < 0)
      .reduce((s, t) => s + Math.abs(t.amountCents), 0),
    transactionCount: txs.length,
    byCategory: [...byCategoryMap.entries()]
      .map(([name, cents]) => ({
        name,
        cents,
        color: categoryList.find((c) => c.name === name)?.color ?? "#94a3b8",
      }))
      .sort((a, b) => b.cents - a.cents),
    byPerson: members.map((m) => ({
      name: m.name,
      color: m.avatarColor,
      personalCents: spent
        .filter((t) => t.scope === "personal" && t.ownerUserId === m.id)
        .reduce((s, t) => s + t.amountCents, 0),
      sharedCents: spent
        .filter((t) => t.scope === "shared")
        .reduce((s, t) => s + t.amountCents, 0),
    })),
    byPeriod: [...byPeriodMap.entries()]
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    byWeekday,
    topMerchants: [...byMerchantMap.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.cents - a.cents)
      .slice(0, 10),
    uncategorizedCents: byCategoryMap.get("Uncategorized") ?? 0,
  };
}

export function suggestAlerts(
  summaries: BudgetSummary[],
  billList: { name: string; amountCents: number; dueDay: number }[],
  currency = "USD",
  timezone = "UTC",
) {
  const alerts: { level: "over" | "warning" | "info"; text: string }[] = [];
  for (const s of summaries) {
    if (s.health.status === "over") {
      alerts.push({
        level: "over",
        text: `${s.name} is over by ${formatMoney(Math.abs(s.health.remainingCents), currency)} — next cycle resets on ${s.bounds.end}.`,
      });
    } else if (s.health.status === "warning") {
      alerts.push({
        level: "warning",
        text: `${s.name} is ${Math.round(s.health.usedPct)}% used with ${s.bounds.remainingDays + 1} day(s) left.`,
      });
    }
  }
  const today = Number(todayISO(timezone).slice(8, 10));
  const upcoming = billList.filter((b) => b.dueDay >= today && b.dueDay <= today + 7);
  if (upcoming.length) {
    alerts.push({
      level: "info",
      text: `${upcoming.length} recurring bill(s) due within 7 days: ${upcoming.map((b) => b.name).join(", ")}.`,
    });
  }
  return alerts;
}
