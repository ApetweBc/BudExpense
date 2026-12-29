"use client";

import { useState } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { createBillAction, deleteBillAction } from "@/app/actions";
import { useServerAction } from "./ActionForm";
import { Badge, Button, Card, EmptyState, Field, Input, Select } from "./ui";
import { formatMoney } from "@/lib/money";

type Bill = {
  id: string;
  name: string;
  amountCents: number;
  dueDay: number;
  categoryId: string | null;
  ownerUserId: string | null;
  active: boolean;
};

export function BillManager({
  bills,
  categories,
  members,
  currency,
}: {
  bills: Bill[];
  categories: { id: string; name: string }[];
  members: { id: string; name: string }[];
  currency: string;
}) {
  const [adding, setAdding] = useState(false);
  const { run, error, pending } = useServerAction();
  const total = bills.filter((b) => b.active).reduce((s, b) => s + b.amountCents, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          <strong className="text-slate-900">{formatMoney(total, currency)}</strong> in recurring bills per month
        </div>
        <Button onClick={() => setAdding((v) => !v)}>
          <Plus className="h-4 w-4" /> {adding ? "Close form" : "Add recurring bill"}
        </Button>
      </div>

      {adding && (
        <Card className="border-brand-200 p-5">
          <form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" action={(fd) => run(() => createBillAction(fd), () => setAdding(false))}>
            <Field label="Bill name">
              <Input name="name" required placeholder="Rent" />
            </Field>
            <Field label="Amount">
              <Input name="amount" type="number" step="0.01" min="0.01" required placeholder="0.00" />
            </Field>
            <Field label="Due day (1–31)">
              <Input name="dueDay" type="number" min="1" max="31" defaultValue="1" required />
            </Field>
            <Field label="Who pays">
              <Select name="ownerUserId" defaultValue="">
                <option value="">Shared</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            </Field>
            <Field label="Category">
              <Select name="categoryId" defaultValue="">
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={pending}>Save bill</Button>
            </div>
          </form>
          {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
        </Card>
      )}

      {bills.length === 0 ? (
        <EmptyState
          title="No recurring bills yet"
          description="Track rent, utilities, insurance, and subscriptions so shared bills never surprise you."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {bills.map((b) => (
            <Card key={b.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-brand-600" />
                  <p className="truncate font-semibold text-slate-900">{b.name}</p>
                  <Badge tone={b.ownerUserId ? "indigo" : "sky"}>
                    {b.ownerUserId ? (members.find((m) => m.id === b.ownerUserId)?.name ?? "Personal") : "Shared"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">Due on the {b.dueDay}{ordinal(b.dueDay)} of each month</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-900">{formatMoney(b.amountCents, currency)}</span>
                <button
                  onClick={() => {
                    if (window.confirm(`Remove recurring bill "${b.name}"?`)) run(() => deleteBillAction(b.id));
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete bill"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
}
