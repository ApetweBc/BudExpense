import type { CategoryKind } from "@/db/schema";

export type DefaultCategory = {
  name: string;
  icon: string;
  color: string;
  kind: CategoryKind;
  keywords: string[];
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Groceries", icon: "shopping-cart", color: "#16a34a", kind: "both", keywords: ["grocery", "groceries", "supermarket", "whole foods", "trader joe", "walmart", "costco", "aldi", "kroger", "safeway", "tesco", "albert heijn"] },
  { name: "Housing", icon: "home", color: "#4f46e5", kind: "shared", keywords: ["rent", "mortgage", "landlord", "hoa", "property tax"] },
  { name: "Utilities", icon: "zap", color: "#eab308", kind: "shared", keywords: ["electric", "water bill", "internet", "gas bill", "utility", "utilities", "phone bill", "fiber", "comcast", "verizon", "at&t"] },
  { name: "Dining Out", icon: "utensils", color: "#f97316", kind: "both", keywords: ["restaurant", "cafe", "coffee", "starbucks", "mcdonald", "pizza", "sushi", "doordash", "ubereats", "grubhub", "deliveroo", "bar", "bakery"] },
  { name: "Transport", icon: "car", color: "#0ea5e9", kind: "both", keywords: ["gas station", "fuel", "uber", "lyft", "taxi", "metro", "transit", "parking", "toll", "shell", "exxon", "chevron", "bp ", "train"] },
  { name: "Health", icon: "heart-pulse", color: "#ec4899", kind: "both", keywords: ["pharmacy", "doctor", "dental", "clinic", "hospital", "cvs", "walgreens", "gym", "fitness", "insurance health"] },
  { name: "Shopping", icon: "shopping-bag", color: "#8b5cf6", kind: "both", keywords: ["amazon", "target", "ebay", "etsy", "ikea", "zara", "apple store", "clothing", "shoes"] },
  { name: "Entertainment", icon: "clapperboard", color: "#14b8a6", kind: "both", keywords: ["netflix", "spotify", "hulu", "disney", "cinema", "movie", "steam", "playstation", "xbox", "concert", "ticket"] },
  { name: "Subscriptions", icon: "repeat", color: "#6366f1", kind: "both", keywords: ["subscription", "monthly membership", "icloud", "dropbox", "adobe", "chatgpt", "youtube premium"] },
  { name: "Kids & Family", icon: "baby", color: "#f43f5e", kind: "both", keywords: ["daycare", "childcare", "school", "diaper", "toys", "babysitter"] },
  { name: "Personal", icon: "user", color: "#a855f7", kind: "personal", keywords: ["haircut", "salon", "hobby", "books", "personal"] },
  { name: "Shared Bills", icon: "users", color: "#0284c7", kind: "shared", keywords: ["shared bill", "household"] },
  { name: "Income", icon: "banknote", color: "#22c55e", kind: "both", keywords: ["payroll", "salary", "paycheck", "direct deposit", "refund", "reimbursement"] },
  { name: "Uncategorized", icon: "circle-help", color: "#94a3b8", kind: "both", keywords: [] },
];

export function pickCategoryForDescription<T extends { name: string; keywords: string[] }>(
  description: string,
  rules: T[],
): string | null {
  const text = description.toLowerCase();
  // Rules are ordered by priority (most specific / user rules first).
  for (const rule of rules) {
    if (rule.keywords.some((kw) => kw && text.includes(kw.toLowerCase()))) {
      return rule.name;
    }
  }
  return null;
}
