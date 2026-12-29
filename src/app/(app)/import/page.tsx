import { format } from "date-fns";
import { Building2, CheckCircle2, Lock } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { getHouseholdBasics, getImportBatches, getTransactions } from "@/services/queries";
import { BANK_CONNECTORS } from "@/lib/bank-connectors/registry";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ImportWizard } from "@/components/ImportWizard";

export default async function ImportPage() {
  const ctx = await requireAuth();
  const [txs, batches, basics] = await Promise.all([
    getTransactions(ctx, { limit: 10000 }),
    getImportBatches(ctx),
    getHouseholdBasics(ctx),
  ]);
  const fingerprints = txs.map((t) => t.fingerprint);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import & Bank Connections"
        subtitle="Bring in transactions from a CSV today — bank sync adapters are ready when you are."
      />

      <ImportWizard
        existingFingerprints={fingerprints}
        members={basics.members}
        defaultOwnerId={ctx.user.id}
        currency={ctx.household.currency}
      />

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Direct bank connections</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {BANK_CONNECTORS.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-brand-600" />
                  <h3 className="font-bold text-slate-900">{c.displayName}</h3>
                </div>
                <Badge tone={c.isConfigured() ? "emerald" : "slate"}>
                  {c.isConfigured() ? "Configured" : "Not connected"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-slate-600">{c.description}</p>
              <p className="mt-1 text-[11px] text-slate-400">{c.regions}</p>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-brand-600">
                  Setup steps
                </summary>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-600">
                  {c.setupSteps.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </details>
            </Card>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5" />
          Bank adapters use the same deduplication and audit trail as CSV imports. No credentials are stored in the database.
        </p>
      </section>

      <Card className="p-5">
        <h2 className="mb-3 text-base font-bold text-slate-900">Import history</h2>
        {batches.length === 0 ? (
          <p className="text-sm text-slate-500">No imports yet. Your completed imports will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">File / Source</th>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3 text-right">Added</th>
                  <th className="px-4 py-3 text-right">Duplicates</th>
                  <th className="px-4 py-3 text-right">Errors</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{b.fileName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {format(new Date(b.startedAt), "MMM d, yyyy 'at' h:mm a")}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700">{b.importedCount}</td>
                    <td className="px-4 py-3 text-right text-amber-700">{b.duplicateCount}</td>
                    <td className="px-4 py-3 text-right text-rose-700">{b.errorCount}</td>
                    <td className="px-4 py-3">
                      <Badge tone="emerald"><CheckCircle2 className="mr-1 h-3 w-3" />{b.status}</Badge>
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
