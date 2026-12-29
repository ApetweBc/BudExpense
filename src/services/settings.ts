import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { households, users } from "@/db/schema";
import { changedFields, recordAudit, type AuditClient } from "@/lib/audit";
import { hashPassword, verifyPassword, type AuthContext } from "@/lib/auth";

const householdSchema = z.object({
  name: z.string().trim().min(1).max(100),
  currency: z.string().trim().min(3).max(5),
  timezone: z.string().trim().min(1).max(80),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4f46e5"),
});

export async function updateHousehold(ctx: AuthContext, raw: z.infer<typeof householdSchema>) {
  const input = householdSchema.parse(raw);
  const [before] = await db
    .select()
    .from(households)
    .where(eq(households.id, ctx.household.id))
    .limit(1);
  const [after] = await db
    .update(households)
    .set({ ...input, currency: input.currency.toUpperCase(), updatedAt: new Date() })
    .where(eq(households.id, ctx.household.id))
    .returning();
  const diff = changedFields(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>,
  );
  await recordAudit(db as AuditClient, {
    householdId: ctx.household.id,
    actorUserId: ctx.user.id,
    action: "household.update",
    entityType: "household",
    entityId: ctx.household.id,
    summary: `Updated household settings (${after.name}, ${after.currency})`,
    before: diff.before,
    after: diff.after,
  });
}

export async function updateProfile(ctx: AuthContext, raw: z.infer<typeof profileSchema>) {
  const input = profileSchema.parse(raw);
  const [after] = await db
    .update(users)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(users.id, ctx.user.id))
    .returning();
  await recordAudit(db as AuditClient, {
    householdId: ctx.household.id,
    actorUserId: ctx.user.id,
    action: "user.profile_update",
    entityType: "user",
    entityId: ctx.user.id,
    summary: `${ctx.user.name} updated their profile`,
    after: { name: after.name, avatarColor: after.avatarColor },
  });
}

export async function changePassword(ctx: AuthContext, current: string, next: string) {
  if (next.length < 8) throw new Error("New password must be at least 8 characters");
  const [user] = await db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1);
  if (!user || !(await verifyPassword(current, user.passwordHash))) {
    throw new Error("Current password is incorrect");
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(next), updatedAt: new Date() })
    .where(eq(users.id, ctx.user.id));
  await recordAudit(db as AuditClient, {
    householdId: ctx.household.id,
    actorUserId: ctx.user.id,
    action: "user.password_change",
    entityType: "user",
    entityId: ctx.user.id,
    summary: `${ctx.user.name} changed their password`,
  });
}

export async function rotateInviteCode(ctx: AuthContext) {
  const { randomBytes } = await import("node:crypto");
  const inviteCode = randomBytes(6).toString("hex").toUpperCase();
  await db
    .update(households)
    .set({ inviteCode, updatedAt: new Date() })
    .where(eq(households.id, ctx.household.id));
  await recordAudit(db as AuditClient, {
    householdId: ctx.household.id,
    actorUserId: ctx.user.id,
    action: "household.invite_rotated",
    entityType: "household",
    entityId: ctx.household.id,
    summary: `${ctx.user.name} generated a new invite code`,
  });
  return inviteCode;
}
