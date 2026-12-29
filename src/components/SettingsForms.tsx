"use client";

import { useState } from "react";
import { Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  changePasswordAction,
  createCategoryAction,
  createRuleAction,
  deleteCategoryAction,
  deleteRuleAction,
  rotateInviteCodeAction,
  updateHouseholdAction,
  updateProfileAction,
} from "@/app/actions";
import { ActionForm, useServerAction } from "./ActionForm";
import { Badge, Button, Card, Field, Input, Select } from "./ui";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "SEK", "NOK", "DKK", "ZAR", "INR", "JPY"];
const TIMEZONES = [
  "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Amsterdam", "Asia/Tokyo",
  "Australia/Sydney",
];

export function HouseholdForm({
  name,
  currency,
  timezone,
}: {
  name: string;
  currency: string;
  timezone: string;
}) {
  const tzs = Array.from(new Set([timezone, ...TIMEZONES]));
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-bold text-slate-900">Household</h2>
      <ActionForm action={updateHouseholdAction} resetOnSuccess={false} className="grid gap-3 sm:grid-cols-3">
        <Field label="Household name">
          <Input name="name" defaultValue={name} required />
        </Field>
        <Field label="Currency">
          <Select name="currency" defaultValue={currency}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Timezone" hint="Used to display input timestamps.">
          <Select name="timezone" defaultValue={timezone}>
            {tzs.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
          </Select>
        </Field>
        <div className="sm:col-span-3">
          <Button type="submit">Save household settings</Button>
        </div>
      </ActionForm>
    </Card>
  );
}

export function ProfileForm({
  name,
  email,
  avatarColor,
}: {
  name: string;
  email: string;
  avatarColor: string;
}) {
  return (
    <Card className="p-5">
      <h2 className="mb-1 text-base font-bold text-slate-900">Your profile</h2>
      <p className="mb-4 text-xs text-slate-500">{email}</p>
      <ActionForm action={updateProfileAction} resetOnSuccess={false} className="grid gap-3 sm:grid-cols-2">
        <Field label="Display name">
          <Input name="name" defaultValue={name} required />
        </Field>
        <Field label="Avatar color">
          <div className="flex items-center gap-2">
            <input
              type="color"
              name="avatarColor"
              defaultValue={avatarColor}
              className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
            />
            <span className="text-xs text-slate-500">Shown throughout the app</span>
          </div>
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit">Save profile</Button>
        </div>
      </ActionForm>
    </Card>
  );
}

export function InviteCard({ code, memberCount }: { code: string; memberCount: number }) {
  const { run, pending } = useServerAction();
  const [copied, setCopied] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/invite/${code}` : `/invite/${code}`;

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">Invite your spouse</h2>
        <Badge tone={memberCount >= 2 ? "emerald" : "amber"}>{memberCount} / 2 members</Badge>
      </div>
      {memberCount >= 2 ? (
        <p className="text-sm text-slate-600">
          Your household is full. Both of you can sign in and manage your own personal budgets plus the shared bills.
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">
            Share this link or code so your spouse can create their account and personal budget.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold tracking-widest text-slate-900">{code}</code>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              <Copy className="h-4 w-4" /> {copied ? "Copied link" : "Copy invite link"}
            </Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => run(() => rotateInviteCodeAction())}>
              <RefreshCw className="h-4 w-4" /> New code
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function PasswordForm() {
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-bold text-slate-900">Change password</h2>
      <ActionForm action={changePasswordAction} className="grid gap-3 sm:grid-cols-3">
        <Field label="Current password">
          <Input name="current" type="password" required autoComplete="current-password" />
        </Field>
        <Field label="New password" hint="At least 8 characters">
          <Input name="next" type="password" minLength={8} required autoComplete="new-password" />
        </Field>
        <div className="flex items-end">
          <Button type="submit">Update password</Button>
        </div>
      </ActionForm>
    </Card>
  );
}

export function CategoryRulesManager({
  categories,
  rules,
}: {
  categories: { id: string; name: string; kind: string }[];
  rules: { id: string; keyword: string; categoryId: string | null }[];
}) {
  const { run, error, pending } = useServerAction();
  return (
    <Card className="p-5 space-y-5">
      <div>
        <h2 className="text-base font-bold text-slate-900">Categories</h2>
        <p className="mb-3 text-xs text-slate-500">Categories with kind Personal, Shared, or Both show up in the right forms.</p>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5 text-xs font-medium text-slate-700">
              {c.name} <Badge tone="slate">{c.kind}</Badge>
              <button
                onClick={() => {
                  if (window.confirm(`Delete category "${c.name}"? Existing entries become uncategorized.`)) {
                    run(() => deleteCategoryAction(c.id));
                  }
                }}
                className="rounded-full p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                aria-label={`Delete ${c.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <ActionForm
          action={createCategoryAction}
          className="mt-3 grid gap-3 sm:grid-cols-4"
        >
          <Field label="New category">
            <Input name="name" required placeholder="e.g. Pets" />
          </Field>
          <Field label="Applies to">
            <Select name="kind" defaultValue="both">
              <option value="both">Both</option>
              <option value="personal">Personal</option>
              <option value="shared">Shared</option>
            </Select>
          </Field>
          <Field label="Color">
            <Input name="color" type="color" defaultValue="#64748b" className="h-[42px] w-full p-1" />
          </Field>
          <div className="flex items-end">
            <Button type="submit"><Plus className="h-4 w-4" /> Add</Button>
          </div>
        </ActionForm>
      </div>

      <div className="border-t border-slate-100 pt-5">
        <h2 className="text-base font-bold text-slate-900">Auto-categorize rules</h2>
        <p className="mb-3 text-xs text-slate-500">
          When importing CSVs, descriptions containing a keyword are assigned to that category. Your rules take priority over built-in ones.
        </p>
        <div className="mb-3 flex flex-wrap gap-2">
          {rules.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-medium text-brand-700">
              {r.keyword} → {categories.find((c) => c.id === r.categoryId)?.name ?? "—"}
              <button
                onClick={() => run(() => deleteRuleAction(r.id))}
                className="rounded-full p-1 hover:bg-brand-100"
                aria-label={`Delete rule ${r.keyword}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
          {rules.length === 0 && <p className="text-xs text-slate-500">No custom rules yet — built-in keywords still apply.</p>}
        </div>
        <ActionForm action={createRuleAction} className="grid gap-3 sm:grid-cols-3">
          <Field label="Keyword">
            <Input name="keyword" required placeholder="e.g. petco" />
          </Field>
          <Field label="Category">
            <Select name="categoryId" required defaultValue="">
              <option value="" disabled>Choose category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={pending}>Add rule</Button>
          </div>
        </ActionForm>
        {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
      </div>
    </Card>
  );
}
