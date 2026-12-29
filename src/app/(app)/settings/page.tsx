import { requireAuth } from "@/lib/auth";
import { getHouseholdBasics } from "@/services/queries";
import { PageHeader } from "@/components/ui";
import {
  CategoryRulesManager,
  HouseholdForm,
  InviteCard,
  PasswordForm,
  ProfileForm,
} from "@/components/SettingsForms";

export default async function SettingsPage() {
  const ctx = await requireAuth();
  const basics = await getHouseholdBasics(ctx);
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Household details, invite, categories, and security." />
      <div className="grid gap-4 lg:grid-cols-2">
        <HouseholdForm
          name={ctx.household.name}
          currency={ctx.household.currency}
          timezone={ctx.household.timezone}
        />
        <ProfileForm
          name={ctx.user.name}
          email={ctx.user.email}
          avatarColor={ctx.user.avatarColor}
        />
        <InviteCard code={ctx.household.inviteCode} memberCount={basics.members.length} />
        <PasswordForm />
      </div>
      <CategoryRulesManager categories={basics.categoryList} rules={basics.ruleList} />
    </div>
  );
}
