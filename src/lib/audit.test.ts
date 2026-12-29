import { describe, expect, it } from "vitest";
import { changedFields, sanitizeSnapshot } from "./audit";

describe("audit sanitization", () => {
  it("redacts sensitive keys", () => {
    const out = sanitizeSnapshot({ passwordHash: "secret", email: "a@b.com", token: "abc" });
    expect(out).toEqual({ passwordHash: "[redacted]", email: "a@b.com", token: "[redacted]" });
  });

  it("returns only changed non-sensitive fields", () => {
    const diff = changedFields(
      { amountCents: 1000, description: "Old", passwordHash: "x" },
      { amountCents: 1500, description: "Old", passwordHash: "y" },
    );
    expect(diff.before).toEqual({ amountCents: 1000 });
    expect(diff.after).toEqual({ amountCents: 1500 });
  });
});
