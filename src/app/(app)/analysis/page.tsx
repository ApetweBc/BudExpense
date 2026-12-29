import Link from "next/link";
import { format, subDays, subMonths } from "date-fns";
import { requireAuth } from "@/lib/auth";
import { todayISO } from "@/lib/cycles";
import { getAnalysisData } from "@/services/queries";
import { PageHeader, cn } from "@/components/ui";
import { AnalysisCharts } from "@/components/AnalysisCharts";

export default async function AnalysisPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; by?: string }>;
}) {
  const ctx = await requireAuth();
  const { range = "30d", by } = await searchParams;
  const today = todayISO(ctx.household.timezone);
  const end = today;
  let start: string;
  if (range === "7d") start = format(subDays(new Date(`${today}T12:00:00`), 6), "yyyy-MM-dd");
  else if (range === "90d") start = format(subDays(new Date(`${today}T12:00:00`), 89), "yyyy-MM-dd");
  else if (range === "year") start = format(subMonths(new Date(`${today}T12:00:00`), 12), "yyyy-MM-dd");
  else start = format(subDays(new Date(`${today}T12:00:00`), 29), "yyyy-MM-dd");

  const groupBy = by === "month" || by === "day" ? by : range === "year" ? "month" : "week";
  const data = await getAnalysisData(ctx, start, end, groupBy);

  const ranges = [
    { key: "7d", label: "7 days" },
    { key: "30d", label: "30 days" },
    { key: "90d", label: "90 days" },
    { key: "year", label: "12 months" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analysis"
        subtitle={`${format(new Date(`${start}T12:00:00`), "MMM d")} – ${format(new Date(`${end}T12:00:00`), "MMM d, yyyy")} · Patterns across your household`}
        action={
          <div className="flex flex-wrap gap-2">
            {ranges.map((r) => (
              <Link
                key={r.key}
                href={`/analysis?range=${r.key}`}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs font-semibold transition",
                  range === r.key
                    ? "bg-brand-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {r.label}
              </Link>
            ))}
          </div>
        }
      />
      <AnalysisCharts data={data} currency={ctx.household.currency} />
    </div>
  );
}
