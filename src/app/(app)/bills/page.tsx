import { requireAuth } from "@/lib/auth";
import { getHouseholdBasics } from "@/services/queries";
import { PageHeader } from "@/components/ui";
import { BillManager } from "@/components/BillManager";

export default async function BillsPage() {
  const ctx = await requireAuth();
  const basics = await getHouseholdBasics(ctx);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Recurring Bills"
        subtitle="Keep monthly shared bills and personal subscriptions visible before they hit."
      />
      <BillManager
        bills={basics.billList}
        categories={basics.categoryList}
        members={basics.members}
        currency={ctx.household.currency}
      />
    </div>
  );
}
