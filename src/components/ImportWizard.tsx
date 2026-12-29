"use client";

import { useMemo, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { commitImportAction } from "@/app/actions";
import {
  csvRowsToDrafts,
  guessMapping,
  parseCsvText,
  type ColumnMapping,
  type DateStyle,
} from "@/lib/csv";
import { formatMoney } from "@/lib/money";
import { Badge, Button, Card, Field, Select, cn } from "./ui";

export function ImportWizard({
  existingFingerprints,
  members,
  defaultOwnerId,
  currency,
}: {
  existingFingerprints: string[];
  members: { id: string; name: string }[];
  defaultOwnerId: string;
  currency: string;
}) {
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    date: "",
    description: "",
    amount: "",
  });
  const [dateStyle, setDateStyle] = useState<DateStyle>("auto");
  const [scope, setScope] = useState<"personal" | "shared">("shared");
  const [ownerUserId, setOwnerUserId] = useState(defaultOwnerId);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const known = useMemo(() => new Set(existingFingerprints), [existingFingerprints]);
  const drafts = useMemo(
    () => (rows.length ? csvRowsToDrafts(rows, mapping, { dateStyle }) : []),
    [rows, mapping, dateStyle],
  );
  const validDrafts = drafts.filter((d) => !d.error);
  const duplicateCount = validDrafts.filter((d) => known.has(d.fingerprint)).length;
  const uniqueDraftFps = new Set(validDrafts.map((d) => d.fingerprint));
  const errorCount = drafts.length - validDrafts.length;

  async function handleFile(file: File) {
    setError(null);
    setResult(null);
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (!parsed.headers.length || !parsed.rows.length) {
      setError("Could not find any rows with headers in that CSV.");
      return;
    }
    setFileName(file.name);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setMapping(guessMapping(parsed.headers));
  }

  function updateMap(key: keyof ColumnMapping, value: string) {
    setMapping((prev) => ({ ...prev, [key]: value || undefined }));
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="mb-1 text-base font-bold text-slate-900">Import a CSV file</h2>
        <p className="mb-4 text-xs text-slate-500">
          Export a CSV from your bank, map the columns, preview, and import. Duplicates are skipped automatically, and every import is logged.
        </p>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
          <FileSpreadsheet className="h-8 w-8 text-brand-600" />
          <span className="mt-2 text-sm font-semibold text-slate-900">
            {fileName || "Choose a .csv file"}
          </span>
          <span className="mt-1 text-xs text-slate-500">Processed locally in your browser before saving</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </label>
        {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      </Card>

      {rows.length > 0 && (
        <>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">1. Map columns</h3>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {(
                [
                  ["date", "Date *"],
                  ["description", "Description *"],
                  ["amount", "Amount (single column)"],
                  ["debit", "Debit / Money out"],
                  ["credit", "Credit / Money in"],
                  ["merchant", "Merchant"],
                  ["category", "Category"],
                  ["externalId", "Transaction ID"],
                ] as [keyof ColumnMapping, string][]
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <Select
                    value={mapping[key] ?? ""}
                    onChange={(e) => updateMap(key, e.target.value)}
                  >
                    <option value="">— not used —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </Select>
                </Field>
              ))}
              <Field label="Date format">
                <Select value={dateStyle} onChange={(e) => setDateStyle(e.target.value as DateStyle)}>
                  <option value="auto">Auto-detect</option>
                  <option value="yyyy-mm-dd">YYYY-MM-DD</option>
                  <option value="mm/dd/yyyy">MM/DD/YYYY</option>
                  <option value="dd/mm/yyyy">DD/MM/YYYY</option>
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">2. Assign these transactions</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Scope">
                <Select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as "personal" | "shared")}
                >
                  <option value="shared">Shared bills / household</option>
                  <option value="personal">Personal budget</option>
                </Select>
              </Field>
              {scope === "personal" && (
                <Field label="Person">
                  <Select value={ownerUserId} onChange={(e) => setOwnerUserId(e.target.value)}>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </Select>
                </Field>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="mr-2 text-sm font-bold text-slate-900">3. Preview</h3>
              <Badge tone="indigo">{drafts.length} rows</Badge>
              <Badge tone="emerald">{uniqueDraftFps.size} new</Badge>
              {duplicateCount > 0 && <Badge tone="amber">{duplicateCount} duplicates</Badge>}
              {errorCount > 0 && <Badge tone="rose">{errorCount} errors</Badge>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {drafts.slice(0, 20).map((d) => {
                    const duplicate = !d.error && known.has(d.fingerprint);
                    return (
                      <tr key={d.rowNumber} className={cn(d.error && "bg-rose-50/50")}>
                        <td className="px-3 py-2 text-slate-400">{d.rowNumber}</td>
                        <td className="px-3 py-2 text-slate-600">{d.occurredOn || "—"}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{d.description}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatMoney(Math.abs(d.amountCents), currency)}
                        </td>
                        <td className="px-3 py-2">
                          {d.error ? (
                            <Badge tone="rose">{d.error}</Badge>
                          ) : duplicate ? (
                            <Badge tone="amber">Duplicate</Badge>
                          ) : (
                            <Badge tone="emerald">New</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {drafts.length > 20 && (
                <p className="mt-2 text-xs text-slate-500">Showing first 20 of {drafts.length} rows.</p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {result ? (
                <p className="text-sm font-semibold text-emerald-700">{result}</p>
              ) : (
                <p className="text-xs text-slate-500">
                  Amounts: debits are expenses, credits are refunds/income. Categories are matched by keyword rules.
                </p>
              )}
              <Button
                disabled={busy || uniqueDraftFps.size === 0 || !mapping.date || (!mapping.amount && !mapping.debit && !mapping.credit)}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  const res = await commitImportAction({
                    drafts,
                    fileName,
                    scope,
                    ownerUserId: scope === "personal" ? ownerUserId : null,
                    columnMapping: mapping,
                  });
                  setBusy(false);
                  if (!res.ok) {
                    setError(res.error);
                  } else {
                    setResult(
                      `Imported ${res.result.importedCount} transaction(s); skipped ${res.result.duplicateCount} duplicate(s) and ${res.result.errorCount} error(s).`,
                    );
                    setRows([]);
                    setFileName("");
                  }
                }}
              >
                <Upload className="h-4 w-4" /> {busy ? "Importing…" : `Import ${uniqueDraftFps.size} new row(s)`}
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
