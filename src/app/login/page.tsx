import { redirect } from "next/navigation";
import { db } from "@/db";
import { households } from "@/db/schema";
import { getAuthContext } from "@/lib/auth";
import { Card } from "@/components/ui";
import { LoginForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const ctx = await getAuthContext();
  if (ctx) redirect("/");
  const [existing] = await db.select({ id: households.id }).from(households).limit(1);
  if (!existing) redirect("/setup");

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-2xl font-extrabold text-white">
            B
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to your shared budget</p>
        </div>
        <Card className="p-6 sm:p-8">
          <LoginForm />
        </Card>
      </div>
    </div>
  );
}
