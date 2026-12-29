"use client";

import { useState } from "react";
import { loginAction, setupAction, joinAction } from "@/app/actions";
import { Button, Field, Input, Select } from "./ui";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="space-y-4"
      action={async (fd) => {
        setPending(true);
        setError(null);
        const res = await loginAction(fd);
        if (!res.ok) {
          setError(res.error);
          setPending(false);
        }
      }}
    >
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" required autoComplete="current-password" />
      </Field>
      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <Button className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function SetupForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="space-y-4"
      action={async (fd) => {
        setPending(true);
        setError(null);
        const res = await setupAction(fd);
        if (!res.ok) {
          setError(res.error);
          setPending(false);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Household name">
          <Input name="householdName" required placeholder="Our Home" />
        </Field>
        <Field label="Currency">
          <Select name="currency" defaultValue="USD">
            {["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "SEK", "NOK", "DKK", "ZAR", "INR", "JPY"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Timezone" hint="All entry timestamps are stored in UTC and shown in this timezone.">
        <Select name="timezone" defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}>
          {Array.from(new Set([
            Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
            "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
            "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Amsterdam", "Asia/Tokyo",
            "Australia/Sydney",
          ])).map((tz) => (
            <option key={tz} value={tz}>{tz}</option>
          ))}
        </Select>
      </Field>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-3 text-sm font-semibold text-slate-900">Your account</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name">
            <Input name="yourName" required placeholder="Alex" />
          </Field>
          <Field label="Email">
            <Input name="email" type="email" required placeholder="alex@example.com" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Password" hint="At least 8 characters.">
            <Input name="password" type="password" minLength={8} required autoComplete="new-password" />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-3 text-sm font-semibold text-slate-900">Starting budgets</p>
        <p className="mb-3 text-xs text-slate-500">
          You can change these anytime. Your spouse gets their own personal budget when they join, plus you share the Shared Bills budget.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Personal budget">
            <Input name="personalBudget" type="number" min="0" step="0.01" defaultValue="1000" />
          </Field>
          <Field label="Personal cycle">
            <Select name="personalCycle" defaultValue="monthly">
              <option value="weekly">1 week</option>
              <option value="biweekly">2 weeks</option>
              <option value="monthly">1 month</option>
            </Select>
          </Field>
          <Field label="Shared Bills budget">
            <Input name="sharedBudget" type="number" min="0" step="0.01" defaultValue="2000" />
          </Field>
          <Field label="Shared cycle">
            <Select name="sharedCycle" defaultValue="monthly">
              <option value="weekly">1 week</option>
              <option value="biweekly">2 weeks</option>
              <option value="monthly">1 month</option>
            </Select>
          </Field>
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <Button className="w-full" disabled={pending}>
        {pending ? "Creating…" : "Create household"}
      </Button>
    </form>
  );
}

export function JoinForm({ code }: { code: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="space-y-4"
      action={async (fd) => {
        setPending(true);
        setError(null);
        const res = await joinAction(code, fd);
        if (!res.ok) {
          setError(res.error);
          setPending(false);
        }
      }}
    >
      <Field label="Your name">
        <Input name="name" required placeholder="Sam" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" required placeholder="sam@example.com" />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <Input name="password" type="password" minLength={8} required autoComplete="new-password" />
      </Field>
      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <Button className="w-full" disabled={pending}>
        {pending ? "Joining…" : "Join household"}
      </Button>
    </form>
  );
}
