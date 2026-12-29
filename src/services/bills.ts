import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { recurringBills } from "@/db/schema";
import { changedFields, recordAudit, type Tx } from "@/lib/audit";
import { isHouseholdMember, type AuthContext } from "@/lib/auth";
import { formatMoney } from "@/lib/money";

export const billSchema = z.object({
  name: z.string().trim().min(1).max(100),
  amountCents: z.number().int().min(1),
  dueDay: z.number().int().min(1).max(31),
  categoryId: z.string().uuid().nullable().optional(),
  ownerUserId: z.string().uuid().nullable().optional(),
  active: z.boolean().default(true),
});

export async function createBill(ctx: AuthContext, raw: z.infer<typeof billSchema>) {
  const input = billSchema.parse(raw);
  if (
    input.ownerUserId &&
    input.ownerUserId !== ctx.user.id &&
    !(await isHouseholdMember(ctx.household.id, input.ownerUserId))
  ) {
    throw new Error("Selected person is not in your household");
  }
  return db.transaction(async (tx: Tx) => {
    const [row] = await tx
      .insert(recurringBills)
      .values({
        ...input,
        householdId: ctx.household.id,
        ownerUserId: input.ownerUserId ?? null,
        categoryId: input.categoryId ?? null,
        createdBy: ctx.user.id,
      })
      .returning();
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "bill.create",
      entityType: "recurring_bill",
      entityId: row.id,
      summary: `Added recurring bill "${row.name}" (${formatMoney(row.amountCents, ctx.household.currency)} on day ${row.dueDay})`,
      after: row as unknown as Record<string, unknown>,
    });
    return row;
  });
}

export async function updateBill(
  ctx: AuthContext,
  id: string,
  raw: z.infer<typeof billSchema>,
) {
  const input = billSchema.parse(raw);
  if (
    input.ownerUserId &&
    input.ownerUserId !== ctx.user.id &&
    !(await isHouseholdMember(ctx.household.id, input.ownerUserId))
  ) {
    throw new Error("Selected person is not in your household");
  }
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(recurringBills)
      .where(and(eq(recurringBills.id, id), eq(recurringBills.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Bill not found");
    const [after] = await tx
      .update(recurringBills)
      .set({
        ...input,
        ownerUserId: input.ownerUserId ?? null,
        categoryId: input.categoryId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(recurringBills.id, id))
      .returning();
    const diff = changedFields(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
    );
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "bill.update",
      entityType: "recurring_bill",
      entityId: id,
      summary: `Updated recurring bill "${after.name}"`,
      before: diff.before,
      after: diff.after,
    });
    return after;
  });
}

export async function deleteBill(ctx: AuthContext, id: string) {
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(recurringBills)
      .where(and(eq(recurringBills.id, id), eq(recurringBills.householdId, ctx.household.id)))
      .limit(1);
    if (!before) return;
    await tx.delete(recurringBills).where(eq(recurringBills.id, id));
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "bill.delete",
      entityType: "recurring_bill",
      entityId: id,
      summary: `Removed recurring bill "${before.name}"`,
      before: before as unknown as Record<string, unknown>,
    });
  });
}
