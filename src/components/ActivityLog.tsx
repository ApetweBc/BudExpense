"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { Badge, Card, EmptyState, Input, Select, cn } from "./ui";

export type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  occurredAt: string;
  actor: { id: string; name: string; avatarColor: string } | null;
};

export function ActivityLog({ rows, timezone }: { rows: AuditRow[]; timezone: string }) {
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const actors = useMemo(() => {
    const m = new Map<string, string>();
    rows.forEach((r) => r.actor && m.set(r.actor.id, r.actor.name));
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return rows.filter((r) => {
      if (actor !== "all" && (r.actor?.id ?? "system") !== actor) return false;
      if (q && !`${r.summary} ${r.action} ${r.entityType}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, actor]);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search actions, descriptions, entities…"
              className="pl-9"
            />
          </div>
          <Select value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="all">Everyone</option>
            {actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            <option value="system">System</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No activity found" description="Every create, edit, delete, and import will show up here with a precise timestamp." />
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {filtered.map((r) => {
            const isOpen = expanded === r.id;
            const hasDetails = Boolean(
              (r.before && Object.keys(r.before).length) || (r.after && Object.keys(r.after).length),
            );
            return (
              <div key={r.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: r.actor?.avatarColor ?? "#94a3b8" }}
                      >
                        {(r.actor?.name ?? "S").slice(0, 1).toUpperCase()}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{r.actor?.name ?? "System"}</span>
                      <Badge tone={r.action.includes("delete") ? "rose" : r.action.includes("create") || r.action.includes("import") ? "emerald" : "slate"}>
                        {r.action}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-700">{r.summary}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {format(new Date(r.occurredAt), "MMM d, yyyy 'at' h:mm:ss a")} · {timezone} · {r.entityType}
                      {r.entityId ? ` · ${r.entityId.slice(0, 8)}` : ""}
                    </p>
                  </div>
                  {hasDetails && (
                    <button
                      onClick={() => setExpanded(isOpen ? null : r.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                      aria-label="Toggle details"
                    >
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                {isOpen && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="mb-1 text-xs font-semibold text-slate-500">Before</p>
                      <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                        {JSON.stringify(r.before ?? {}, null, 2)}
                      </pre>
                    </div>
                    <div className="rounded-xl bg-emerald-50/50 p-3">
                      <p className="mb-1 text-xs font-semibold text-slate-500">After / changes</p>
                      <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                        {JSON.stringify(r.after ?? {}, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
