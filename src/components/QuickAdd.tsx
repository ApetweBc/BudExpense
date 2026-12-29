"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { createTransactionAction } from "@/app/actions";
import { Button, Card, Field, Input, Select } from "./ui";
import { todayISO } from "@/lib/cycles";

export function QuickAdd({
  categories,
  members,
  defaultOwnerId,
  currency,
  timezone,
}: {
  categories: { id: string; name: string; kind: string }[];
  members: { id: string; name: string }[];
  defaultOwnerId: string;
  currency: string;
  timezone: string;
}) {
  const [scope, setScope] = useState<"personal" | "shared">("personal");
  const [open, setOpen] = useState(false);
  const today = todayISO(timezone);

  const visibleCategories = categories.filter(
    (c) => c.kind === "both" || c.kind === scope || c.name === "Uncategorized",
  );

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Quick add</h2>
          <p className="text-xs text-slate-500">Every entry is timestamped and logged automatically.</p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Scope">
          <button
            type="button"
            onClick={() => setScope("personal")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${scope === "personal" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600"}`}
          >
            Personal
          </button>
          <button
            type="button"
            onClick={() => setScope("shared")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${scope === "shared" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600"}`}
          >
            Shared bill
          </button>
        </div>
      </div>

      <form
        className="space-y-3"
        action={async (form) => {
          const res = await createTransactionAction(form);
          if (res.ok) setOpen(false);
        }}
      >
        <input type="hidden" name="scope" value={scope} />
        <input type="hidden" name="ownerUserId" value={scope === "shared" ? "" : defaultOwnerId} />
        {!open && <input type="hidden" name="occurredOn" value={today} />}
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <Field label="Amount">
              <Input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" inputMode="decimal" />
            </Field>
          </div>
          <div className="sm:col-span-5">
            <Field label="What was it?">
              <Input name="description" required maxLength={200} placeholder="Groceries at Trader Joe's" />
            </Field>
          </div>
          <div className="sm:col-span-4">
            <Field label="Category">
              <Select name="categoryId" defaultValue="">
                <option value="">Auto / Uncategorized</option>
                {visibleCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>

        {open && (
          <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
            <Field label="Type">
              <Select name="kind" defaultValue="expense">
                <option value="expense">Expense</option>
                <option value="income">Income / Refund</option>
              </Select>
            </Field>
            <Field label="Date">
              <Input name="occurredOn" type="date" defaultValue={todayISO()} required />
            </Field>
            <Field label="Merchant">
              <Input name="merchant" placeholder="Optional" />
            </Field>
            <Field label="Note">
              <Input name="note" placeholder="Optional" />
            </Field>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            {open ? "Hide extra fields" : "Add date, merchant, or note"}
          </button>
          <Button type="submit" className="py-2 text-xs">
            <Plus className="h-4 w-4" /> Save {currency} entry
          </Button>
        </div>
      </form>
    </Card>
  );
}
