import { db } from "@/db";
import { auditEvents } from "@/db/schema";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type AuditClient = Pick<typeof db, "insert"> | Pick<Tx, "insert">;

export type AuditInput = {
  householdId: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
};

const SENSITIVE_KEYS = /password|hash|token|secret|invitecode/i;

export function sanitizeSnapshot(
  value: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!value) return null;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = SENSITIVE_KEYS.test(key) ? "[redacted]" : val;
  }
  return out;
}

export function changedFields(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): { before: Record<string, unknown>; after: Record<string, unknown> } {
  const b = before ?? {};
  const a = after ?? {};
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  const diffBefore: Record<string, unknown> = {};
  const diffAfter: Record<string, unknown> = {};
  for (const key of keys) {
    if (JSON.stringify(b[key]) !== JSON.stringify(a[key])) {
      if (!SENSITIVE_KEYS.test(key)) {
        diffBefore[key] = b[key] ?? null;
        diffAfter[key] = a[key] ?? null;
      }
    }
  }
  return { before: diffBefore, after: diffAfter };
}

/** Must be called inside a transaction so the audit row commits atomically with the change. */
export async function recordAudit(tx: AuditClient, input: AuditInput): Promise<void> {
  await tx.insert(auditEvents).values({
    householdId: input.householdId,
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    before: sanitizeSnapshot(input.before),
    after: sanitizeSnapshot(input.after),
    occurredAt: new Date(),
  });
}
