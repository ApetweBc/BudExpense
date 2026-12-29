import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { households } from "@/db/schema";
import { Card } from "@/components/ui";
import { SetupForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const [existing] = await db.select({ id: households.id }).from(households).limit(1);
  if (existing) redirect("/login");

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-2xl font-extrabold text-white">
            B
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Set up BudExpense</h1>
          <p className="mt-1 text-sm text-slate-500">
            A calmer way for two people to see where the money goes — together.
          </p>
        </div>
        <Card className="p-6 sm:p-8">
          <SetupForm />
        </Card>
      </div>
    </div>
  );
}
