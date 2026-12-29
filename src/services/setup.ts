import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  budgets,
  categories,
  categoryRules,
  households,
  users,
  type BudgetCycle,
} from "@/db/schema";
import { recordAudit, type AuditClient, type Tx } from "@/lib/audit";
import { hashPassword, verifyPassword, type AuthContext } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/categories";
import { toCents } from "@/lib/money";
import { todayISO } from "@/lib/cycles";

export const setupSchema = z.object({
  householdName: z.string().trim().min(1).max(100),
  currency: z.string().trim().min(3).max(5).default("USD"),
  timezone: z.string().trim().min(1).max(80).default("UTC"),
  yourName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters"),
  personalCycle: z.enum(["weekly", "biweekly", "monthly"]).default("monthly"),
  personalBudget: z.coerce.number().min(0).default(1000),
  sharedCycle: z.enum(["weekly", "biweekly", "monthly"]).default("monthly"),
  sharedBudget: z.coerce.number().min(0).default(2000),
});

export const joinSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters"),
});

async function seedDefaults(
  tx: Tx,
  householdId: string,
  cycle: BudgetCycle,
  personalLimitCents: number,
  sharedLimitCents: number,
) {
  const created = await tx
    .insert(categories)
    .values(
      DEFAULT_CATEGORIES.map((c, i) => ({
        householdId,
        name: c.name,
        icon: c.icon,
        color: c.color,
        kind: c.kind,
        sortOrder: i,
        isSystem: true,
      })),
    )
    .returning();

  const byName = new Map(created.map((c) => [c.name, c.id]));
  const rules = DEFAULT_CATEGORIES.flatMap((c) =>
    c.keywords.map((keyword) => ({
      householdId,
      keyword,
      categoryId: byName.get(c.name) ?? null,
    })),
  );
  if (rules.length) await tx.insert(categoryRules).values(rules);

  const anchor = todayISO();
  await tx.insert(budgets).values([
    {
      householdId,
      name: "Shared Bills",
      scope: "shared",
      cycle,
      anchorDate: anchor,
      totalLimitCents: sharedLimitCents,
      createdBy: null,
    },
  ]);
  return { byName, anchor };
}

export async function setupHousehold(raw: z.infer<typeof setupSchema>) {
  const input = setupSchema.parse(raw);
  const existing = await db.select({ id: households.id }).from(households).limit(1);
  if (existing.length) throw new Error("A household already exists. Please log in.");

  const inviteCode = randomBytes(6).toString("hex").toUpperCase();
  const passwordHash = await hashPassword(input.password);
  const colors = ["#4f46e5", "#0d9488"];

  return db.transaction(async (tx: Tx) => {
    const [household] = await tx
      .insert(households)
      .values({
        name: input.householdName,
        currency: input.currency.toUpperCase(),
        timezone: input.timezone,
        inviteCode,
      })
      .returning();

    const [user] = await tx
      .insert(users)
      .values({
        householdId: household.id,
        name: input.yourName,
        email: input.email,
        passwordHash,
        avatarColor: colors[0],
      })
      .returning();

    const { anchor } = await seedDefaults(
      tx,
      household.id,
      input.personalCycle,
      toCents(input.personalBudget),
      toCents(input.sharedBudget),
    );

    const [personal] = await tx
      .insert(budgets)
      .values({
        householdId: household.id,
        ownerUserId: user.id,
        name: `${user.name}'s Budget`,
        scope: "personal",
        cycle: input.personalCycle,
        anchorDate: anchor,
        totalLimitCents: toCents(input.personalBudget),
        createdBy: user.id,
      })
      .returning();

    await recordAudit(tx, {
      householdId: household.id,
      actorUserId: user.id,
      action: "household.setup",
      entityType: "household",
      entityId: household.id,
      summary: `Created household "${household.name}" with ${input.currency.toUpperCase()} currency and ${input.personalCycle} cycles`,
      after: {
        name: household.name,
        currency: household.currency,
        timezone: household.timezone,
        personalBudgetCents: personal.totalLimitCents,
        sharedBudgetCents: toCents(input.sharedBudget),
      },
    });

    return { user, household };
  });
}

export async function getInviteHousehold(code: string) {
  const [h] = await db
    .select()
    .from(households)
    .where(eq(households.inviteCode, code.toUpperCase()))
    .limit(1);
  if (!h) return null;
  const members = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.householdId, h.id));
  return { name: h.name, currency: h.currency, memberCount: members.length };
}

export async function joinHousehold(code: string, raw: z.infer<typeof joinSchema>) {
  const input = joinSchema.parse(raw);
  const [household] = await db
    .select()
    .from(households)
    .where(eq(households.inviteCode, code.toUpperCase()))
    .limit(1);
  if (!household) throw new Error("This invite link is invalid.");

  const members = await db.select().from(users).where(eq(users.householdId, household.id));
  if (members.length >= 2) throw new Error("This household already has two members.");
  if (members.some((m) => m.email === input.email)) {
    throw new Error("That email is already part of this household.");
  }

  const template = await db
    .select()
    .from(budgets)
    .where(eq(budgets.householdId, household.id));
  const firstPersonal = template.find((b) => b.scope === "personal");
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx: Tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        householdId: household.id,
        name: input.name,
        email: input.email,
        passwordHash,
        avatarColor: "#0d9488",
      })
      .returning();

    await tx.insert(budgets).values({
      householdId: household.id,
      ownerUserId: user.id,
      name: `${user.name}'s Budget`,
      scope: "personal",
      cycle: firstPersonal?.cycle ?? "monthly",
      anchorDate: firstPersonal?.anchorDate ?? todayISO(household.timezone),
      totalLimitCents: firstPersonal?.totalLimitCents ?? 0,
      createdBy: user.id,
    });

    await recordAudit(tx, {
      householdId: household.id,
      actorUserId: user.id,
      action: "user.joined",
      entityType: "user",
      entityId: user.id,
      summary: `${user.name} joined the household`,
      after: { name: user.name, email: user.email },
    });

    return { user, household };
  });
}

export async function authenticate(email: string, password: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) return null;

  await recordAudit(db as AuditClient, {
    householdId: user.householdId,
    actorUserId: user.id,
    action: "user.login",
    entityType: "user",
    entityId: user.id,
    summary: `${user.name} signed in`,
  });
  return user;
}

export async function recordLogout(ctx: AuthContext) {
  await recordAudit(db as AuditClient, {
    householdId: ctx.household.id,
    actorUserId: ctx.user.id,
    action: "user.logout",
    entityType: "user",
    entityId: ctx.user.id,
    summary: `${ctx.user.name} signed out`,
  });
}
