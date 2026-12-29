import { requireAuth } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireAuth();
  return (
    <AppShell
      householdName={ctx.household.name}
      userName={ctx.user.name}
      avatarColor={ctx.user.avatarColor}
      currency={ctx.household.currency}
    >
      {children}
    </AppShell>
  );
}
