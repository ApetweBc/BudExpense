import { requireAuth } from "@/lib/auth";
import { todayISO } from "@/lib/cycles";
import { getHouseholdBasics, getTransactions } from "@/services/queries";
import { createTransactionAction } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { TransactionManager } from "@/components/TransactionManager";
import { Button, Card, Field, Input, PageHeader, Select } from "@/components/ui";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const ctx = await requireAuth();
  const { new: showNew } = await searchParams;
  const [txs, basics] = await Promise.all([
    getTransactions(ctx, { limit: 2000 }),
    getHouseholdBasics(ctx),
  ]);
  const memberById = new Map(basics.members.map((m) => [m.id, m]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        subtitle="Every entry, who recorded it, and exactly when it was entered."
      />

      {showNew === "1" && (
        <Card className="border-brand-200 p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">Add a new entry</h2>
          <ActionForm action={createTransactionAction} className="grid gap-3 sm:grid-cols-4">
            <Field label="Amount">
              <Input name="amount" type="number" step="0.01" min="0.01" required placeholder="0.00" />
            </Field>
            <Field label="Type">
              <Select name="kind" defaultValue="expense">
                <option value="expense">Expense</option>
                <option value="income">Income / Refund</option>
              </Select>
            </Field>
            <Field label="Date">
              <Input name="occurredOn" type="date" defaultValue={todayISO(ctx.household.timezone)} required />
            </Field>
            <Field label="Scope">
              <Select name="scope" defaultValue="personal">
                <option value="personal">Personal</option>
                <option value="shared">Shared bill</option>
              </Select>
            </Field>
            <Field label="Description">
              <Input name="description" required placeholder="What did you buy?" />
            </Field>
            <Field label="Merchant">
              <Input name="merchant" placeholder="Optional" />
            </Field>
            <Field label="Category">
              <Select name="categoryId" defaultValue="">
                <option value="">Auto / Uncategorized</option>
                {basics.categoryList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Person">
              <Select name="ownerUserId" defaultValue={ctx.user.id}>
                {basics.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            </Field>
            <div className="sm:col-span-4 flex justify-end">
              <Button type="submit">Save entry</Button>
            </div>
          </ActionForm>
        </Card>
      )}

      <TransactionManager
        rows={txs.map((t) => ({
          ...t,
          createdAt: t.createdAt.toISOString(),
          createdByName: t.createdBy ? (memberById.get(t.createdBy)?.name ?? null) : null,
        }))}
        categories={basics.categoryList}
        members={basics.members}
        currency={ctx.household.currency}
      />
    </div>
  );
}
