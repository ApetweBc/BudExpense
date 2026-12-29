import { eq } from "drizzle-orm";
import { categories, categoryRules } from "@/db/schema";
import { DEFAULT_CATEGORIES, pickCategoryForDescription } from "@/lib/categories";
import type { Tx } from "@/lib/audit";

/** Loads household categories + custom keyword rules for auto-categorizing descriptions. */
export async function loadCategoryMatcher(tx: Tx, householdId: string) {
  const categoryRows = await tx
    .select()
    .from(categories)
    .where(eq(categories.householdId, householdId));
  const ruleRows = await tx
    .select()
    .from(categoryRules)
    .where(eq(categoryRules.householdId, householdId));

  const byName = new Map(categoryRows.map((c) => [c.name.toLowerCase(), c.id]));
  const uncategorizedId =
    byName.get("uncategorized") ?? categoryRows.find((c) => c.isSystem)?.id ?? null;

  const rules = [
    ...ruleRows
      .filter((r) => r.categoryId && r.keyword)
      .map((r) => ({
        name: categoryRows.find((c) => c.id === r.categoryId)?.name ?? "",
        keywords: [r.keyword],
      })),
    ...DEFAULT_CATEGORIES.map((c) => ({ name: c.name, keywords: c.keywords })),
  ];

  return {
    byName,
    uncategorizedId,
    resolve(explicitName: string | null | undefined, description: string): string | null {
      if (explicitName) {
        const found = byName.get(explicitName.toLowerCase());
        if (found) return found;
      }
      const matched = pickCategoryForDescription(description, rules);
      return matched ? (byName.get(matched.toLowerCase()) ?? uncategorizedId) : uncategorizedId;
    },
  };
}
