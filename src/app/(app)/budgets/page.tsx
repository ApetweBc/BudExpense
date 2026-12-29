import { requireAuth } from "@/lib/auth";
import { getBudgetSummaries, getHouseholdBasics } from "@/services/queries";
import { PageHeader } from "@/components/ui";
import { BudgetCard } from "@/components/BudgetCard";
import { BudgetEditor } from "@/components/BudgetEditor";

export default async function BudgetsPage() {
  const ctx = await requireAuth();
  const [summaries, basics] = await Promise.all([
    getBudgetSummaries(ctx),
    getHouseholdBasics(ctx),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        subtitle="Personal budgets for each of you, plus the shared bills budget."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {summaries.map((s) => (
          <BudgetCard key={s.id} summary={s} currency={ctx.household.currency} showLink={false} />
        ))}
      </div>
      <BudgetEditor
        summaries={summaries}
        categories={basics.categoryList}
        members={basics.members}
        currentUserId={ctx.user.id}
        currency={ctx.household.currency}
        timezone={ctx.household.timezone}
      />
    </div>
  );
}
