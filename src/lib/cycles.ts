import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
} from "date-fns";
import type { BudgetCycle } from "@/db/schema";
import { formatMoney } from "./money";

export type CycleBounds = {
  start: string;
  end: string;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  progress: number;
};

export function todayISO(timeZone = "UTC"): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return format(new Date(), "yyyy-MM-dd");
  }
}

export function getCycleBounds(
  cycle: BudgetCycle,
  anchorDate: string,
  referenceDate: string = todayISO(),
): CycleBounds {
  const anchor = startOfDay(parseISO(anchorDate));
  const ref = startOfDay(parseISO(referenceDate));

  let start: Date;
  let end: Date;

  if (cycle === "weekly" || cycle === "biweekly") {
    const length = cycle === "weekly" ? 7 : 14;
    const diff = differenceInCalendarDays(ref, anchor);
    const index = Math.floor(diff / length);
    start = addDays(anchor, index * length);
    end = addDays(start, length - 1);
  } else {
    // Monthly cycles follow calendar months so mid-month setup and CSV imports
    // count toward the current month immediately.
    start = startOfMonth(ref);
    end = endOfMonth(ref);
  }

  const totalDays = differenceInCalendarDays(end, start) + 1;
  const elapsedDays = Math.min(totalDays, Math.max(0, differenceInCalendarDays(ref, start) + 1));
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const progress = Math.min(1, elapsedDays / totalDays);

  return {
    start: format(start, "yyyy-MM-dd"),
    end: format(end, "yyyy-MM-dd"),
    totalDays,
    elapsedDays,
    remainingDays,
    progress,
  };
}

export type BudgetHealth = {
  spentCents: number;
  limitCents: number;
  remainingCents: number;
  projectedCents: number;
  safeTodayCents: number;
  usedPct: number;
  status: "over" | "warning" | "ontrack" | "ahead";
  message: string;
};

export function computeBudgetHealth(
  limitCents: number,
  spentCents: number,
  bounds: CycleBounds,
  rolloverCents = 0,
  currency = "USD",
): BudgetHealth {
  const available = limitCents + (bounds.elapsedDays <= 1 ? rolloverCents : 0);
  const remainingCents = available - spentCents;
  const usedPct = available > 0 ? (spentCents / available) * 100 : 0;
  const projectedCents =
    bounds.elapsedDays > 0
      ? Math.round((spentCents / bounds.elapsedDays) * bounds.totalDays)
      : 0;
  const daysLeft = bounds.remainingDays + 1;
  const safeTodayCents = Math.max(0, Math.round(remainingCents / daysLeft));

  let status: BudgetHealth["status"] = "ontrack";
  let message = "You're pacing well for this cycle.";
  if (remainingCents < 0) {
    status = "over";
    message = `Over by ${formatMoney(Math.abs(remainingCents), currency)} — no shame, just reset and go.`;
  } else if (usedPct >= 75 || projectedCents > available) {
    status = "warning";
    message = "Spending is picking up — keep an eye on the rest of this cycle.";
  } else if (usedPct <= bounds.progress * 100 - 15) {
    status = "ahead";
    message = "Nice work — you're under pace for this cycle.";
  }

  return {
    spentCents,
    limitCents: available,
    remainingCents,
    projectedCents,
    safeTodayCents,
    usedPct,
    status,
    message,
  };
}

export function cycleLabel(cycle: BudgetCycle): string {
  switch (cycle) {
    case "weekly":
      return "1 week";
    case "biweekly":
      return "2 weeks";
    case "monthly":
      return "1 month";
  }
}

export function cycleRangeLabel(bounds: CycleBounds): string {
  const s = parseISO(bounds.start);
  const e = parseISO(bounds.end);
  if (format(s, "yyyy-MM") === format(e, "yyyy-MM")) {
    return `${format(s, "MMM d")} – ${format(e, "d, yyyy")}`;
  }
  return `${format(s, "MMM d, yyyy")} – ${format(e, "MMM d, yyyy")}`;
}
