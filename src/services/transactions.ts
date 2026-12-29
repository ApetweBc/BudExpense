import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { transactions, type Scope } from "@/db/schema";
import { changedFields, recordAudit, type Tx } from "@/lib/audit";
import { formatMoney, makeFingerprint } from "@/lib/money";
import { isHouseholdMember, type AuthContext } from "@/lib/auth";
import { loadCategoryMatcher } from "./categorize";

export const transactionInputSchema = z.object({
  scope: z.enum(["personal", "shared"]),
  ownerUserId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  amountCents: z.number().int().min(1),
  kind: z.enum(["expense", "income"]).default("expense"),
  description: z.string().trim().min(1, "Description is required").max(200),
  merchant: z.string().trim().max(200).nullable().optional(),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date"),
  note: z.string().trim().max(1000).nullable().optional(),
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;

async function resolveOwner(ctx: AuthContext, ownerUserId?: string | null) {
  const candidate = ownerUserId ?? ctx.user.id;
  if (candidate !== ctx.user.id && !(await isHouseholdMember(ctx.household.id, candidate))) {
    throw new Error("Selected person is not in your household");
  }
  return candidate;
}

export async function createTransaction(ctx: AuthContext, raw: TransactionInput) {
  const input = transactionInputSchema.parse(raw);
  const signed = input.kind === "income" ? -input.amountCents : input.amountCents;
  const ownerUserId = input.scope === "shared" ? null : await resolveOwner(ctx, input.ownerUserId);
  const fingerprint = makeFingerprint({
    occurredOn: input.occurredOn,
    amountCents: signed,
    description: input.description,
  });

  return db.transaction(async (tx: Tx) => {
    const matcher = await loadCategoryMatcher(tx, ctx.household.id);
    const [row] = await tx
      .insert(transactions)
      .values({
        householdId: ctx.household.id,
        scope: input.scope,
        ownerUserId,
        categoryId: input.categoryId ?? matcher.resolve(null, input.description),
        amountCents: signed,
        description: input.description,
        merchant: input.merchant ?? null,
        occurredOn: input.occurredOn,
        source: "manual",
        fingerprint,
        note: input.note ?? null,
        createdBy: ctx.user.id,
      })
      .returning();

    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "transaction.create",
      entityType: "transaction",
      entityId: row.id,
      summary: `Added ${formatMoney(Math.abs(signed), ctx.household.currency)} ${signed < 0 ? "income" : "expense"} "${input.description}"`,
      after: row as unknown as Record<string, unknown>,
    });
    return row;
  });
}

export async function updateTransaction(ctx: AuthContext, id: string, raw: TransactionInput) {
  const input = transactionInputSchema.parse(raw);
  const signed = input.kind === "income" ? -input.amountCents : input.amountCents;
  const ownerUserId = input.scope === "shared" ? null : await resolveOwner(ctx, input.ownerUserId);

  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Transaction not found");
    const matcher = await loadCategoryMatcher(tx, ctx.household.id);

    const [after] = await tx
      .update(transactions)
      .set({
        scope: input.scope,
        ownerUserId,
        categoryId: input.categoryId ?? matcher.resolve(null, input.description),
        amountCents: signed,
        description: input.description,
        merchant: input.merchant ?? null,
        occurredOn: input.occurredOn,
        note: input.note ?? null,
        fingerprint: makeFingerprint({
          occurredOn: input.occurredOn,
          amountCents: signed,
          description: input.description,
        }),
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, id))
      .returning();

    const diff = changedFields(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
    );
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "transaction.update",
      entityType: "transaction",
      entityId: id,
      summary: `Updated "${after.description}" (${formatMoney(Math.abs(signed), ctx.household.currency)})`,
      before: diff.before,
      after: diff.after,
    });
    return after;
  });
}

export async function deleteTransaction(ctx: AuthContext, id: string) {
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Transaction not found");

    await tx.delete(transactions).where(eq(transactions.id, id));
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "transaction.delete",
      entityType: "transaction",
      entityId: id,
      summary: `Deleted "${before.description}" (${formatMoney(Math.abs(before.amountCents), ctx.household.currency)})`,
      before: before as unknown as Record<string, unknown>,
    });
  });
}

export function normalizeScope(scope: Scope): Scope {
  return scope === "shared" ? "shared" : "personal";
}
