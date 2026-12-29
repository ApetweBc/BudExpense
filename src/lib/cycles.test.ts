import { describe, expect, it } from "vitest";
import { computeBudgetHealth, getCycleBounds } from "./cycles";

describe("getCycleBounds", () => {
  it("computes weekly cycles from anchor", () => {
    const b = getCycleBounds("weekly", "2026-01-05", "2026-01-14");
    expect(b.start).toBe("2026-01-12");
    expect(b.end).toBe("2026-01-18");
    expect(b.totalDays).toBe(7);
    expect(b.elapsedDays).toBe(3);
    expect(b.remainingDays).toBe(4);
  });

  it("computes biweekly cycles from anchor", () => {
    const b = getCycleBounds("biweekly", "2026-01-01", "2026-01-20");
    expect(b.start).toBe("2026-01-15");
    expect(b.end).toBe("2026-01-28");
    expect(b.totalDays).toBe(14);
  });

  it("computes calendar-month cycles", () => {
    const jan = getCycleBounds("monthly", "2026-01-15", "2026-01-15");
    expect(jan.start).toBe("2026-01-01");
    expect(jan.end).toBe("2026-01-31");
    expect(jan.totalDays).toBe(31);

    const feb = getCycleBounds("monthly", "2026-01-31", "2026-02-10");
    expect(feb.start).toBe("2026-02-01");
    expect(feb.end).toBe("2026-02-28");
  });
});

describe("computeBudgetHealth", () => {
  const bounds = getCycleBounds("weekly", "2026-01-05", "2026-01-08"); // day 4 of 7

  it("computes safe-to-spend and ahead status", () => {
    const h = computeBudgetHealth(70000, 10000, bounds);
    expect(h.remainingCents).toBe(60000);
    expect(h.safeTodayCents).toBe(15000); // 4 days left incl. today
    expect(h.status).toBe("ahead");
  });

  it("flags over budget", () => {
    const h = computeBudgetHealth(50000, 60000, bounds);
    expect(h.remainingCents).toBe(-10000);
    expect(h.safeTodayCents).toBe(0);
    expect(h.status).toBe("over");
  });

  it("flags warning when projected over limit", () => {
    const h = computeBudgetHealth(50000, 38000, bounds);
    expect(h.status).toBe("warning");
    expect(h.projectedCents).toBe(66500);
  });
});
