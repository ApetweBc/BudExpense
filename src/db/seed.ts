import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { households, users } from "./schema";
import { setupHousehold, joinHousehold } from "@/services/setup";
import { createTransaction } from "@/services/transactions";
import { commitImportRows } from "@/services/imports";
import { createBill } from "@/services/bills";
import { getBudgetSummaries, getActivity } from "@/services/queries";
import { todayISO } from "@/lib/cycles";
import { parseCsvText, guessMapping, csvRowsToDrafts } from "@/lib/csv";
import type { AuthContext } from "@/lib/auth";

function ctxFor(user: typeof users.$inferSelect, household: typeof households.$inferSelect): AuthContext {
  return {
    user: {
      id: user.id,
      householdId: user.householdId,
      name: user.name,
      email: user.email,
      avatarColor: user.avatarColor,
    },
    household: {
      id: household.id,
      name: household.name,
      currency: household.currency,
      timezone: household.timezone,
      inviteCode: household.inviteCode,
    },
  };
}

async function main() {
  const existing = await db.select({ id: households.id }).from(households).limit(1);
  if (existing.length) {
    console.log("Household already exists — skipping seed.");
    return;
  }

  const { user: alex, household } = await setupHousehold({
    householdName: "The Rivera Household",
    currency: "USD",
    timezone: "America/New_York",
    yourName: "Alex",
    email: "alex@example.com",
    password: "Password123!",
    personalCycle: "monthly",
    personalBudget: 800,
    sharedCycle: "monthly",
    sharedBudget: 2500,
  });
  const alexCtx = ctxFor(alex, household);

  const { user: sam } = await joinHousehold(household.inviteCode, {
    name: "Sam",
    email: "sam@example.com",
    password: "Password123!",
  });
  const samCtx = ctxFor(sam, household);

  const today = todayISO(household.timezone);
  const day = (offset: number) => {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };

  await createTransaction(alexCtx, {
    scope: "personal",
    ownerUserId: alex.id,
    amountCents: 1435,
    kind: "expense",
    description: "Morning coffee",
    merchant: "Starbucks",
    occurredOn: day(-1),
  });
  await createTransaction(samCtx, {
    scope: "personal",
    ownerUserId: sam.id,
    amountCents: 3899,
    kind: "expense",
    description: "Running shoes",
    merchant: "Nike",
    occurredOn: day(-3),
  });
  await createTransaction(alexCtx, {
    scope: "shared",
    amountCents: 12450,
    kind: "expense",
    description: "Weekly grocery run",
    merchant: "Trader Joe's",
    occurredOn: day(-2),
  });

  const csv = [
    "Date,Description,Amount",
    `${day(-5)},Electric Bill,118.40`,
    `${day(-6)},Internet Service,79.99`,
    `${day(-7)},Rent Payment,1650.00`,
  ].join("\n");
  const parsed = parseCsvText(csv);
  const drafts = csvRowsToDrafts(parsed.rows, guessMapping(parsed.headers));
  const imported = await commitImportRows(alexCtx, {
    drafts,
    fileName: "bank-statement-sample.csv",
    scope: "shared",
  });

  await createBill(alexCtx, {
    name: "Rent",
    amountCents: 165000,
    dueDay: 1,
    active: true,
  });
  await createBill(samCtx, {
    name: "Internet",
    amountCents: 7999,
    dueDay: 12,
    active: true,
  });

  const summaries = await getBudgetSummaries(alexCtx);
  const activity = await getActivity(alexCtx, { limit: 10 });
  console.log("Seed complete:");
  console.log("  Login: alex@example.com / Password123! (also sam@example.com)");
  console.log("  Invite code:", household.inviteCode);
  console.log("  Budgets:", summaries.map((s) => `${s.name}=${s.health.spentCents} cents`).join(", "));
  console.log("  CSV imported:", imported.importedCount, "rows");
  console.log("  Audit events:", activity.length);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
