import Link from "next/link";
import { getInviteHousehold } from "@/services/setup";
import { Card, LinkButton } from "@/components/ui";
import { JoinForm } from "@/components/AuthForms";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const household = await getInviteHousehold(code);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-2xl font-extrabold text-white">
            B
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Join your household</h1>
        </div>
        <Card className="p-6 sm:p-8">
          {!household ? (
            <div className="text-center">
              <p className="text-sm text-slate-600">This invite link isn&apos;t valid.</p>
              <LinkButton href="/login" className="mt-4">
                Go to sign in
              </LinkButton>
            </div>
          ) : household.memberCount >= 2 ? (
            <div className="text-center">
              <p className="text-sm text-slate-600">
                {household.name} already has two members.
              </p>
              <LinkButton href="/login" className="mt-4">
                Sign in instead
              </LinkButton>
            </div>
          ) : (
            <>
              <p className="mb-5 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
                You&apos;ve been invited to <strong>{household.name}</strong> ({household.currency}).
                You&apos;ll get your own personal budget and share the household bills budget.
              </p>
              <JoinForm code={code.toUpperCase()} />
              <p className="mt-4 text-center text-xs text-slate-500">
                Already have an account? <Link href="/login" className="font-semibold text-brand-600">Sign in</Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
