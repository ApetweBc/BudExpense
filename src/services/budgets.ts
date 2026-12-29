import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { budgetCategories, budgets, type BudgetCycle, type Scope } from "@/db/schema";
import { changedFields, recordAudit, type Tx } from "@/lib/audit";
import { isHouseholdMember, type AuthContext } from "@/lib/auth";
import { formatMoney } from "@/lib/money";

export const budgetSchema = z.object({
  name: z.string().trim().min(1).max(100),
  scope: z.enum(["personal", "shared"]),
  ownerUserId: z.string().uuid().nullable().optional(),
  cycle: z.enum(["weekly", "biweekly", "monthly"]),
  anchorDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalLimitCents: z.number().int().min(100),
  rollover: z.boolean().default(false),
  categoryLimits: z
    .array(z.object({ categoryId: z.string().uuid(), limitCents: z.number().int().min(0) }))
    .default([]),
});

export type BudgetInput = z.infer<typeof budgetSchema>;

export async function createBudget(ctx: AuthContext, raw: BudgetInput) {
  const input = budgetSchema.parse(raw);
  const candidate = input.ownerUserId ?? ctx.user.id;
  if (
    input.scope === "personal" &&
    candidate !== ctx.user.id &&
    !(await isHouseholdMember(ctx.household.id, candidate))
  ) {
    throw new Error("Selected person is not in your household");
  }
  const ownerUserId = input.scope === "personal" ? candidate : null;

  return db.transaction(async (tx: Tx) => {
    const [row] = await tx
      .insert(budgets)
      .values({
        householdId: ctx.household.id,
        ownerUserId,
        name: input.name,
        scope: input.scope,
        cycle: input.cycle as BudgetCycle,
        anchorDate: input.anchorDate,
        totalLimitCents: input.totalLimitCents,
        rollover: input.rollover,
        createdBy: ctx.user.id,
      })
      .returning();

    if (input.categoryLimits.length) {
      await tx.insert(budgetCategories).values(
        input.categoryLimits
          .filter((c) => c.limitCents > 0)
          .map((c) => ({ budgetId: row.id, categoryId: c.categoryId, limitCents: c.limitCents })),
      );
    }

    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "budget.create",
      entityType: "budget",
      entityId: row.id,
      summary: `Created ${row.scope} budget "${row.name}" (${formatMoney(row.totalLimitCents, ctx.household.currency)}, ${row.cycle})`,
      after: row as unknown as Record<string, unknown>,
    });
    return row;
  });
}

export async function updateBudget(ctx: AuthContext, id: string, raw: BudgetInput) {
  const input = budgetSchema.parse(raw);
  const candidate = input.ownerUserId ?? ctx.user.id;
  if (
    input.scope === "personal" &&
    candidate !== ctx.user.id &&
    !(await isHouseholdMember(ctx.household.id, candidate))
  ) {
    throw new Error("Selected person is not in your household");
  }
  const ownerUserId = input.scope === "personal" ? candidate : null;

  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Budget not found");

    const [after] = await tx
      .update(budgets)
      .set({
        ownerUserId,
        name: input.name,
        scope: input.scope as Scope,
        cycle: input.cycle as BudgetCycle,
        anchorDate: input.anchorDate,
        totalLimitCents: input.totalLimitCents,
        rollover: input.rollover,
        updatedAt: new Date(),
      })
      .where(eq(budgets.id, id))
      .returning();

    await tx.delete(budgetCategories).where(eq(budgetCategories.budgetId, id));
    const limits = input.categoryLimits.filter((c) => c.limitCents > 0);
    if (limits.length) {
      await tx.insert(budgetCategories).values(
        limits.map((c) => ({ budgetId: id, categoryId: c.categoryId, limitCents: c.limitCents })),
      );
    }

    const diff = changedFields(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
    );
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "budget.update",
      entityType: "budget",
      entityId: id,
      summary: `Updated budget "${after.name}" (${formatMoney(after.totalLimitCents, ctx.household.currency)}, ${after.cycle})`,
      before: diff.before,
      after: { ...diff.after, categoryLimits: limits },
    });
    return after;
  });
}

export async function deleteBudget(ctx: AuthContext, id: string) {
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Budget not found");
    await tx.delete(budgets).where(eq(budgets.id, id));
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "budget.delete",
      entityType: "budget",
      entityId: id,
      summary: `Deleted budget "${before.name}"`,
      before: before as unknown as Record<string, unknown>,
    });
  });
}
