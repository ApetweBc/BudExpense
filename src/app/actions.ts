"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAuth, destroySession } from "@/lib/auth";
import { toCents } from "@/lib/money";
import { todayISO } from "@/lib/cycles";
import { commitImportRows } from "@/services/imports";
import * as txService from "@/services/transactions";
import * as budgetService from "@/services/budgets";
import * as categoryService from "@/services/categories";
import * as billService from "@/services/bills";
import * as settingsService from "@/services/settings";
import { authenticate, joinHousehold, recordLogout, setupHousehold } from "@/services/setup";
import { createSession } from "@/lib/auth";
import type { CsvDraft, ColumnMapping } from "@/lib/csv";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export type ActionResult = { ok: true } | { ok: false; error: string };

function toResult(fn: () => Promise<unknown>): Promise<ActionResult> {
  return fn()
    .then(() => {
      revalidateAll();
      return { ok: true } as const;
    })
    .catch((err) => ({ ok: false, error: err instanceof Error ? err.message : "Something went wrong" }));
}

function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function nullableStr(form: FormData, key: string): string | null {
  const v = str(form, key);
  return v || null;
}

function cents(form: FormData, key: string): number {
  return toCents(str(form, key).replace(/[$,\s]/g, ""));
}

function transactionFromForm(form: FormData) {
  return {
    scope: str(form, "scope") === "shared" ? ("shared" as const) : ("personal" as const),
    ownerUserId: nullableStr(form, "ownerUserId"),
    categoryId: nullableStr(form, "categoryId"),
    amountCents: cents(form, "amount"),
    kind: str(form, "kind") === "income" ? ("income" as const) : ("expense" as const),
    description: str(form, "description"),
    merchant: nullableStr(form, "merchant"),
    occurredOn: str(form, "occurredOn") || todayISO(),
    note: nullableStr(form, "note"),
  };
}

export async function createTransactionAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => txService.createTransaction(ctx, transactionFromForm(form)));
}

export async function updateTransactionAction(id: string, form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => txService.updateTransaction(ctx, id, transactionFromForm(form)));
}

export async function deleteTransactionAction(id: string): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => txService.deleteTransaction(ctx, id));
}

function budgetFromForm(form: FormData) {
  const limits: { categoryId: string; limitCents: number }[] = [];
  for (const [key, value] of form.entries()) {
    if (key.startsWith("limit_") && value) {
      limits.push({ categoryId: key.slice(6), limitCents: cents(form, key) });
    }
  }
  return {
    name: str(form, "name"),
    scope: str(form, "scope") === "shared" ? ("shared" as const) : ("personal" as const),
    ownerUserId: nullableStr(form, "ownerUserId"),
    cycle: z.enum(["weekly", "biweekly", "monthly"]).parse(str(form, "cycle")),
    anchorDate: str(form, "anchorDate") || todayISO(),
    totalLimitCents: cents(form, "totalLimit"),
    rollover: form.get("rollover") === "on",
    categoryLimits: limits,
  };
}

export async function createBudgetAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => budgetService.createBudget(ctx, budgetFromForm(form)));
}

export async function updateBudgetAction(id: string, form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => budgetService.updateBudget(ctx, id, budgetFromForm(form)));
}

export async function deleteBudgetAction(id: string): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => budgetService.deleteBudget(ctx, id));
}

export async function createCategoryAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() =>
    categoryService.createCategory(ctx, {
      name: str(form, "name"),
      icon: str(form, "icon") || "tag",
      color: str(form, "color") || "#64748b",
      kind: z.enum(["personal", "shared", "both"]).parse(str(form, "kind") || "both"),
    }),
  );
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => categoryService.deleteCategory(ctx, id));
}

export async function createRuleAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() =>
    categoryService.createRule(ctx, {
      keyword: str(form, "keyword"),
      categoryId: str(form, "categoryId"),
    }),
  );
}

export async function deleteRuleAction(id: string): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => categoryService.deleteRule(ctx, id));
}

function billFromForm(form: FormData) {
  return {
    name: str(form, "name"),
    amountCents: cents(form, "amount"),
    dueDay: Number(str(form, "dueDay") || "1"),
    categoryId: nullableStr(form, "categoryId"),
    ownerUserId: nullableStr(form, "ownerUserId"),
    active: form.get("active") !== "false",
  };
}

export async function createBillAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => billService.createBill(ctx, billFromForm(form)));
}

export async function updateBillAction(id: string, form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => billService.updateBill(ctx, id, billFromForm(form)));
}

export async function deleteBillAction(id: string): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => billService.deleteBill(ctx, id));
}

export async function updateHouseholdAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() =>
    settingsService.updateHousehold(ctx, {
      name: str(form, "name"),
      currency: str(form, "currency"),
      timezone: str(form, "timezone"),
    }),
  );
}

export async function updateProfileAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() =>
    settingsService.updateProfile(ctx, {
      name: str(form, "name"),
      avatarColor: str(form, "avatarColor") || "#4f46e5",
    }),
  );
}

export async function changePasswordAction(form: FormData): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() =>
    settingsService.changePassword(ctx, str(form, "current"), str(form, "next")),
  );
}

export async function rotateInviteCodeAction(): Promise<ActionResult> {
  const ctx = await requireAuth();
  return toResult(() => settingsService.rotateInviteCode(ctx));
}

export async function logoutAction() {
  const ctx = await requireAuth();
  await recordLogout(ctx);
  await destroySession();
  redirect("/login");
}

export async function commitImportAction(payload: {
  drafts: CsvDraft[];
  fileName: string;
  scope: "personal" | "shared";
  ownerUserId?: string | null;
  columnMapping?: ColumnMapping;
}) {
  const ctx = await requireAuth();
  try {
    const result = await commitImportRows(ctx, {
      drafts: payload.drafts.slice(0, 5000),
      fileName: payload.fileName,
      scope: payload.scope,
      ownerUserId: payload.ownerUserId,
      sourceType: "csv",
      columnMapping: payload.columnMapping,
    });
    revalidateAll();
    return { ok: true as const, result };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Import failed",
    };
  }
}

export async function loginAction(form: FormData): Promise<ActionResult> {
  const email = str(form, "email");
  const password = str(form, "password");
  const user = await authenticate(email, password);
  if (!user) return { ok: false, error: "Invalid email or password." };
  await createSession(user.id);
  redirect("/");
}

export async function setupAction(form: FormData): Promise<ActionResult> {
  let user;
  try {
    ({ user } = await setupHousehold({
      householdName: str(form, "householdName"),
      currency: str(form, "currency") || "USD",
      timezone: str(form, "timezone") || "UTC",
      yourName: str(form, "yourName"),
      email: str(form, "email"),
      password: str(form, "password"),
      personalCycle: z.enum(["weekly", "biweekly", "monthly"]).parse(str(form, "personalCycle") || "monthly"),
      personalBudget: Number(str(form, "personalBudget") || "1000"),
      sharedCycle: z.enum(["weekly", "biweekly", "monthly"]).parse(str(form, "sharedCycle") || "monthly"),
      sharedBudget: Number(str(form, "sharedBudget") || "2000"),
    }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Setup failed" };
  }
  await createSession(user.id);
  redirect("/");
}

export async function joinAction(code: string, form: FormData): Promise<ActionResult> {
  let user;
  try {
    ({ user } = await joinHousehold(code, {
      name: str(form, "name"),
      email: str(form, "email"),
      password: str(form, "password"),
    }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not join household" };
  }
  await createSession(user.id);
  redirect("/");
}
