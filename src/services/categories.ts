import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { categories, categoryRules, type CategoryKind } from "@/db/schema";
import { changedFields, recordAudit, type Tx } from "@/lib/audit";
import type { AuthContext } from "@/lib/auth";

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  icon: z.string().trim().default("tag"),
  color: z.string().trim().default("#64748b"),
  kind: z.enum(["personal", "shared", "both"]).default("both"),
});

export const ruleSchema = z.object({
  keyword: z.string().trim().min(2).max(100),
  categoryId: z.string().uuid(),
});

export async function createCategory(ctx: AuthContext, raw: z.infer<typeof categorySchema>) {
  const input = categorySchema.parse(raw);
  return db.transaction(async (tx: Tx) => {
    const [row] = await tx
      .insert(categories)
      .values({ ...input, kind: input.kind as CategoryKind, householdId: ctx.household.id })
      .returning();
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "category.create",
      entityType: "category",
      entityId: row.id,
      summary: `Created category "${row.name}"`,
      after: row as unknown as Record<string, unknown>,
    });
    return row;
  });
}

export async function updateCategory(
  ctx: AuthContext,
  id: string,
  raw: z.infer<typeof categorySchema>,
) {
  const input = categorySchema.parse(raw);
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Category not found");
    const [after] = await tx
      .update(categories)
      .set({ ...input, kind: input.kind as CategoryKind, updatedAt: new Date() })
      .where(eq(categories.id, id))
      .returning();
    const diff = changedFields(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
    );
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "category.update",
      entityType: "category",
      entityId: id,
      summary: `Updated category "${after.name}"`,
      before: diff.before,
      after: diff.after,
    });
    return after;
  });
}

export async function deleteCategory(ctx: AuthContext, id: string) {
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.householdId, ctx.household.id)))
      .limit(1);
    if (!before) throw new Error("Category not found");
    await tx.delete(categories).where(eq(categories.id, id));
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "category.delete",
      entityType: "category",
      entityId: id,
      summary: `Deleted category "${before.name}"`,
      before: before as unknown as Record<string, unknown>,
    });
  });
}

export async function createRule(ctx: AuthContext, raw: z.infer<typeof ruleSchema>) {
  const input = ruleSchema.parse(raw);
  return db.transaction(async (tx: Tx) => {
    const [row] = await tx
      .insert(categoryRules)
      .values({ ...input, householdId: ctx.household.id })
      .returning();
    const [cat] = await tx
      .select({ name: categories.name })
      .from(categories)
      .where(eq(categories.id, input.categoryId))
      .limit(1);
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "rule.create",
      entityType: "category_rule",
      entityId: row.id,
      summary: `Auto-categorize "${input.keyword}" → ${cat?.name ?? "category"}`,
      after: row as unknown as Record<string, unknown>,
    });
    return row;
  });
}

export async function deleteRule(ctx: AuthContext, id: string) {
  return db.transaction(async (tx: Tx) => {
    const [before] = await tx
      .select()
      .from(categoryRules)
      .where(and(eq(categoryRules.id, id), eq(categoryRules.householdId, ctx.household.id)))
      .limit(1);
    if (!before) return;
    await tx.delete(categoryRules).where(eq(categoryRules.id, id));
    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: "rule.delete",
      entityType: "category_rule",
      entityId: id,
      summary: `Removed auto-categorize rule "${before.keyword}"`,
      before: before as unknown as Record<string, unknown>,
    });
  });
}
