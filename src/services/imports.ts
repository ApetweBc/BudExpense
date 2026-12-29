import { eq } from "drizzle-orm";
import { db } from "@/db";
import { importBatches, transactions, type Scope, type TransactionSource } from "@/db/schema";
import { recordAudit, type Tx } from "@/lib/audit";
import type { CsvDraft, ColumnMapping } from "@/lib/csv";
import { isHouseholdMember, type AuthContext } from "@/lib/auth";
import { loadCategoryMatcher } from "./categorize";

export type CommitImportOptions = {
  drafts: CsvDraft[];
  fileName: string;
  scope: Scope;
  ownerUserId?: string | null;
  sourceType?: "csv" | "bank";
  provider?: string;
  columnMapping?: ColumnMapping;
};

export type ImportResult = {
  batchId: string;
  rowCount: number;
  importedCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: string[];
};

export async function commitImportRows(
  ctx: AuthContext,
  options: CommitImportOptions,
): Promise<ImportResult> {
  const source: TransactionSource = options.sourceType ?? "csv";
  const candidateOwner = options.ownerUserId ?? ctx.user.id;
  if (
    options.scope === "personal" &&
    candidateOwner !== ctx.user.id &&
    !(await isHouseholdMember(ctx.household.id, candidateOwner))
  ) {
    throw new Error("Selected person is not in your household");
  }
  const ownerUserId = options.scope === "shared" ? null : candidateOwner;
  const errors = options.drafts
    .filter((d) => d.error)
    .map((d) => `Row ${d.rowNumber}: ${d.error}`);

  return db.transaction(async (tx: Tx) => {
    const existingRows = await tx
      .select({ fingerprint: transactions.fingerprint })
      .from(transactions)
      .where(eq(transactions.householdId, ctx.household.id));
    const matcher = await loadCategoryMatcher(tx, ctx.household.id);
    const seen = new Set(existingRows.map((r) => r.fingerprint));

    const [batch] = await tx
      .insert(importBatches)
      .values({
        householdId: ctx.household.id,
        uploadedBy: ctx.user.id,
        sourceType: source,
        provider: options.provider ?? null,
        fileName: options.fileName,
        columnMapping: options.columnMapping
          ? (options.columnMapping as unknown as Record<string, string>)
          : null,
        rowCount: options.drafts.length,
        status: "completed",
        completedAt: new Date(),
      })
      .returning();

    let importedCount = 0;
    let duplicateCount = 0;

    for (const draft of options.drafts) {
      if (draft.error) continue;
      if (seen.has(draft.fingerprint)) {
        duplicateCount++;
        continue;
      }
      seen.add(draft.fingerprint);

      const categoryId = matcher.resolve(draft.categoryName, draft.description);

      const [inserted] = await tx
        .insert(transactions)
        .values({
          householdId: ctx.household.id,
          scope: options.scope,
          ownerUserId,
          categoryId,
          amountCents: draft.amountCents,
          description: draft.description,
          merchant: draft.merchant,
          occurredOn: draft.occurredOn,
          source,
          sourceBatchId: batch.id,
          externalId: draft.externalId,
          fingerprint: draft.fingerprint,
          createdBy: ctx.user.id,
        })
        .onConflictDoNothing()
        .returning({ id: transactions.id });

      if (inserted) importedCount++;
      else duplicateCount++;
    }

    await tx
      .update(importBatches)
      .set({
        importedCount,
        duplicateCount,
        errorCount: errors.length,
        errors: errors.slice(0, 50),
      })
      .where(eq(importBatches.id, batch.id));

    await recordAudit(tx, {
      householdId: ctx.household.id,
      actorUserId: ctx.user.id,
      action: source === "bank" ? "bank.sync" : "import.csv",
      entityType: "import_batch",
      entityId: batch.id,
      summary: `${source === "bank" ? "Bank sync" : "CSV import"} "${options.fileName}": ${importedCount} added, ${duplicateCount} duplicates skipped, ${errors.length} errors`,
      after: {
        fileName: options.fileName,
        provider: options.provider ?? null,
        scope: options.scope,
        rowCount: options.drafts.length,
        importedCount,
        duplicateCount,
        errorCount: errors.length,
      },
    });

    return {
      batchId: batch.id,
      rowCount: options.drafts.length,
      importedCount,
      duplicateCount,
      errorCount: errors.length,
      errors,
    };
  });
}
