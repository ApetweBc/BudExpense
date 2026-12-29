"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { createBudgetAction, deleteBudgetAction, updateBudgetAction } from "@/app/actions";
import { useServerAction } from "./ActionForm";
import { Badge, Button, Card, Field, Input, Select, cn } from "./ui";
import { cycleLabel, cycleRangeLabel, getCycleBounds, todayISO } from "@/lib/cycles";
import { formatMoney } from "@/lib/money";
import type { BudgetSummary } from "@/services/queries";

type Category = { id: string; name: string; color: string; kind: string };

export function BudgetEditor({
  summaries,
  categories,
  members,
  currentUserId,
  currency,
  timezone,
}: {
  summaries: BudgetSummary[];
  categories: Category[];
  members: { id: string; name: string }[];
  currentUserId: string;
  currency: string;
  timezone: string;
}) {
  const { run, error, pending } = useServerAction();
  const [editing, setEditing] = useState<BudgetSummary | "new" | null>(null);
  const today = todayISO(timezone);

  const form = (summary: BudgetSummary | "new") => {
    const b = summary === "new" ? null : summary;
    const isEdit = b !== null;
    const limits = new Map((b?.categoryLimits ?? []).map((l) => [l.categoryId, l.limitCents]));
    return (
      <Card className="border-brand-200 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {isEdit ? `Edit "${b.name}"` : "New budget"}
          </h3>
          <button onClick={() => setEditing(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form
          className="space-y-4"
          action={(fd) => {
            const action = b ? () => updateBudgetAction(b.id, fd) : () => createBudgetAction(fd);
            run(action, () => setEditing(null));
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Budget name">
              <Input name="name" defaultValue={b?.name ?? ""} required placeholder="e.g. Shared Bills" />
            </Field>
            <Field label="Who is it for?">
              <Select name="scope" defaultValue={b?.scope ?? "personal"}>
                <option value="personal">Personal budget</option>
                <option value="shared">Shared bills budget</option>
              </Select>
            </Field>
            <Field label="Person">
              <Select name="ownerUserId" defaultValue={b?.ownerUserId ?? currentUserId}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            </Field>
            <Field label="Cycle">
              <Select name="cycle" defaultValue={b?.cycle ?? "monthly"}>
                <option value="weekly">1 week</option>
                <option value="biweekly">2 weeks</option>
                <option value="monthly">1 month</option>
              </Select>
            </Field>
            <Field label="Total limit">
              <Input
                name="totalLimit"
                type="number"
                step="0.01"
                min="1"
                defaultValue={b ? ((b.health.limitCents) / 100).toFixed(2) : "1000"}
                required
              />
            </Field>
            <Field label="Cycle start anchor" hint="Used for 1-week & 2-week cycles; monthly follows calendar months.">
              <Input name="anchorDate" type="date" defaultValue={b?.anchorDate ?? today} required />
            </Field>
          </div>

          <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">
              Optional category limits
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <Field key={c.id} label={c.name}>
                  <Input
                    name={`limit_${c.id}`}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="No limit"
                    defaultValue={limits.has(c.id) ? (limits.get(c.id)! / 100).toFixed(2) : ""}
                  />
                </Field>
              ))}
            </div>
          </details>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{isEdit ? "Save budget" : "Create budget"}</Button>
          </div>
          {error && <p className="text-sm text-rose-700">{error}</p>}
        </form>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      {editing && form(editing)}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Choose a 1-week, 2-week, or 1-month cycle for each budget. Categories follow their own pace too.
        </p>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> New budget
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {summaries.map((s) => {
          const bounds = getCycleBounds(s.cycle, s.anchorDate, today);
          return (
            <Card key={s.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={s.scope === "shared" ? "sky" : "indigo"}>
                      {s.scope === "shared" ? "Shared" : s.ownerName}
                    </Badge>
                    <Badge tone="slate">{cycleLabel(s.cycle)}</Badge>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{s.name}</h3>
                  <p className="text-xs text-slate-500">{cycleRangeLabel(bounds)} · repeats from {s.anchorDate}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setEditing(s)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600" aria-label="Edit budget">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${s.name}"? History stays in the audit log.`)) {
                        run(() => deleteBudgetAction(s.id));
                      }
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete budget"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex justify-between text-sm">
                <span className="text-slate-600">Spent {formatMoney(s.health.spentCents, currency)}</span>
                <span className="font-semibold text-slate-900">Limit {formatMoney(s.health.limitCents, currency)}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn("h-full rounded-full", s.health.status === "over" ? "bg-rose-500" : s.health.status === "warning" ? "bg-amber-500" : "bg-brand-500")}
                  style={{ width: `${Math.min(100, Math.max(0, s.health.usedPct))}%` }}
                />
              </div>

              {s.categoryLimits.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Category limits</p>
                  {s.categoryLimits.map((l) => {
                    const cat = categories.find((c) => c.id === l.categoryId);
                    const pct = l.limitCents > 0 ? (l.spentCents / l.limitCents) * 100 : 0;
                    return (
                      <div key={l.categoryId}>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700">{cat?.name ?? "Category"}</span>
                          <span className={cn(pct > 100 ? "font-semibold text-rose-600" : "text-slate-500")}>
                            {formatMoney(l.spentCents, currency)} / {formatMoney(l.limitCents, currency)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className={cn("h-full rounded-full", pct > 100 ? "bg-rose-500" : "bg-emerald-500")} style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
