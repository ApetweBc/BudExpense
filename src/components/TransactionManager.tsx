"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Pencil, Search, Trash2, X } from "lucide-react";
import { deleteTransactionAction, updateTransactionAction } from "@/app/actions";
import { useServerAction } from "./ActionForm";
import { Badge, Button, Card, EmptyState, Field, Input, Select, cn } from "./ui";
import { formatMoney } from "@/lib/money";

export type LedgerRow = {
  id: string;
  scope: "personal" | "shared";
  ownerUserId: string | null;
  categoryId: string | null;
  amountCents: number;
  description: string;
  merchant: string | null;
  occurredOn: string;
  source: string;
  note: string | null;
  createdAt: string;
  createdByName: string | null;
};

export function TransactionManager({
  rows,
  categories,
  members,
  currency,
  startWithNew = false,
}: {
  rows: LedgerRow[];
  categories: { id: string; name: string; kind: string }[];
  members: { id: string; name: string }[];
  currency: string;
  startWithNew?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [owner, setOwner] = useState("all");
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState<LedgerRow | null>(null);
  const { run, error, pending } = useServerAction();

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return rows.filter((t) => {
      if (scope !== "all" && t.scope !== scope) return false;
      if (owner !== "all" && (t.ownerUserId ?? "shared") !== owner) return false;
      if (category !== "all" && (t.categoryId ?? "uncat") !== category) return false;
      if (q && !`${t.description} ${t.merchant ?? ""} ${t.note ?? ""}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, query, scope, owner, category]);

  const total = filtered.filter((t) => t.amountCents > 0).reduce((s, t) => s + t.amountCents, 0);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search description, merchant, note…"
              className="pl-9"
            />
          </div>
          <Select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All scopes</option>
            <option value="personal">Personal</option>
            <option value="shared">Shared bills</option>
          </Select>
          <Select value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="all">Everyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
            <option value="shared">Shared</option>
          </Select>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            <option value="uncat">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </div>
      </Card>

      {editing && (
        <Card className="border-brand-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Edit entry</h3>
            <button onClick={() => setEditing(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-4"
            action={(fd) => {
              run(() => updateTransactionAction(editing.id, fd), () => setEditing(null));
            }}
          >
            <Field label="Amount">
              <Input name="amount" type="number" step="0.01" min="0.01" defaultValue={(Math.abs(editing.amountCents) / 100).toFixed(2)} required />
            </Field>
            <Field label="Type">
              <Select name="kind" defaultValue={editing.amountCents < 0 ? "income" : "expense"}>
                <option value="expense">Expense</option>
                <option value="income">Income / Refund</option>
              </Select>
            </Field>
            <Field label="Description" >
              <Input name="description" defaultValue={editing.description} required />
            </Field>
            <Field label="Date">
              <Input name="occurredOn" type="date" defaultValue={editing.occurredOn} required />
            </Field>
            <Field label="Scope">
              <Select name="scope" defaultValue={editing.scope}>
                <option value="personal">Personal</option>
                <option value="shared">Shared bill</option>
              </Select>
            </Field>
            <Field label="Person">
              <Select name="ownerUserId" defaultValue={editing.ownerUserId ?? ""}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                <option value="">Shared / none</option>
              </Select>
            </Field>
            <Field label="Category">
              <Select name="categoryId" defaultValue={editing.categoryId ?? ""}>
                <option value="">Uncategorized</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Merchant">
              <Input name="merchant" defaultValue={editing.merchant ?? ""} />
            </Field>
            <div className="sm:col-span-4 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={pending}>Save changes</Button>
            </div>
          </form>
          {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>{filtered.length} entries shown</span>
          <span className="font-semibold text-slate-900">{formatMoney(total, currency)} total expenses</span>
        </div>
        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState title="Nothing here" description="Try another filter, or add a new expense above." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Who</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {format(new Date(`${t.occurredOn}T12:00:00`), "MMM d, yyyy")}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{t.description}</p>
                      {t.note && <p className="text-xs text-slate-500">{t.note}</p>}
                      <p className="text-[11px] text-slate-400">
                        Logged {format(new Date(t.createdAt), "MMM d, yyyy 'at' h:mm a")} by {t.createdByName ?? "system"}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone="slate">{t.categoryId ? (catById.get(t.categoryId)?.name ?? "Category") : "Uncategorized"}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {t.scope === "shared" ? "Shared" : (memberById.get(t.ownerUserId ?? "")?.name ?? "—")}
                    </td>
                    <td className="px-5 py-3 text-xs uppercase text-slate-500">{t.source}</td>
                    <td className={cn("whitespace-nowrap px-5 py-3 text-right font-semibold", t.amountCents < 0 ? "text-emerald-700" : "text-slate-900")}>
                      {t.amountCents < 0 ? "+" : "-"}{formatMoney(Math.abs(t.amountCents), currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button
                        onClick={() => setEditing(t)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
                        title="Edit"
                        aria-label="Edit transaction"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete "${t.description}"? This will be recorded in the audit log.`)) {
                            run(() => deleteTransactionAction(t.id));
                          }
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                        aria-label="Delete transaction"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
