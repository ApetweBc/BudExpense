# BudExpense

A calm, private web app for **two people (you and your spouse)** to track expenses, stay on top of budgets, and understand where the money goes — without guilt or spreadsheets.

## Features

- **Two-person household**: separate personal budgets for each of you, plus a shared **Shared Bills** budget. Share an invite code to add your spouse.
- **Flexible cycles**: every budget can run on a **1-week**, **2-week**, or **1-month** cycle. Weekly/biweekly repeat from your chosen anchor date; monthly follows calendar months.
- **Beginner-friendly guidance**: "Safe to spend today", pace bars, 75%/90%/over-budget alerts, auto-categorization, and plain-language insights.
- **Full audit trail**: every create, edit, delete, import, sign-in, and settings change writes an `audit_events` row in the same DB transaction, recording **who**, **exact UTC timestamp**, and a before/after diff. View and filter it in **Activity Log**.
- **Analysis dashboard**: spending over time, category pie chart, personal vs household comparison, weekday patterns, top merchants, and highlights.
- **Reports**: current cycle summary, custom date-range category breakdown, shared bills report, even-split view, CSV export, and print / Save as PDF.
- **CSV import**: upload a bank CSV, map columns (including separate debit/credit columns), preview rows, auto-categorize with keyword rules, and skip duplicates automatically. Import history is retained.
- **Bank connector slots**: `BankConnector` interface with Plaid, Teller, and GoCardless adapters scaffolded in `src/lib/bank-connectors/registry.ts`. Add provider credentials when you're ready; synced transactions reuse the same deduplication + audit pipeline.
- **Recurring bills**: track monthly shared bills and personal subscriptions by due day.

## Quick start (local Docker)

```powershell
docker compose up --build
```

Open **http://localhost:3000** (or `http://localhost:$APP_PORT` if you override the port, e.g. `$env:APP_PORT='3005'; docker compose up -d`) and complete the setup wizard. Postgres data is persisted in the `budexpense_db` Docker volume. Host port **5433** is used for Postgres to avoid clashing with other local Postgres instances.

### Local development (without Docker)

Requirements: Node 22+, PostgreSQL 16+.

```powershell
cp .env.example .env
# Set DATABASE_URL to your Postgres instance
npm install
npm run db:migrate
npm run dev
```

Optional demo data (creates `alex@example.com` and `sam@example.com`, password `Password123!`, plus sample transactions and audit events):

```powershell
npm run db:seed
# To wipe all households and start fresh:
npm run db:reset
```

## Deploying later

The app is deployment-agnostic: it needs Node 22+ and any PostgreSQL database via `DATABASE_URL`.

- **Railway / Render / Fly.io**: use the included `Dockerfile`, attach a Postgres service, and set `DATABASE_URL` and `COOKIE_SECURE=true`.
- **Vercel + Neon/Supabase Postgres**: import the repo, set `DATABASE_URL` and `COOKIE_SECURE=true`, and run `npm run db:migrate` against the database once before first launch.
- **Home server / NAS**: `docker compose up -d --build`, put it behind a reverse proxy with HTTPS, and set `COOKIE_SECURE=true`.

Set `COOKIE_SECURE=true` whenever the app is served over HTTPS. Keep `DATABASE_URL` secret and use a strong admin password — this app stores household financial data.

## CSV import notes

- Common date formats are supported (`YYYY-MM-DD`, `MM/DD/YYYY`, `DD/MM/YYYY`), selectable in the mapping step.
- Amounts can be a single column (`$1,234.56`, `(45.20)`, `-45.20`) or separate **debit** and **credit** columns. Debits are recorded as expenses; credits as income/refunds.
- Duplicate detection uses a fingerprint of household + date + amount + normalized description (or the bank's transaction ID when provided), so re-importing the same statement never double-counts.
- Keyword rules on **Settings** take priority over the built-in keyword list.

## Enabling a real bank connection

1. Create credentials with [Plaid](https://plaid.com) (US/Canada), [Teller](https://teller.io) (US), or [GoCardless Bank Account Data](https://gocardless.com/bank-account-data/) (UK/EU).
2. Add the provider's environment variables from `.env.example`.
3. Implement `getAccounts()` and `syncTransactions()` in `src/lib/bank-connectors/registry.ts` using the provider's SDK.
4. Feed returned `NormalizedBankTransaction[]` into `commitImportRows()` in `src/services/imports.ts` with `sourceType: "bank"` — deduplication, categorization, `import_batches`, and audit logging are handled automatically.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Run / build / serve Next.js |
| `npm run db:generate` | Generate a Drizzle SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations (also runs automatically in Docker startup) |
| `npm run db:seed` / `db:reset` | Optional demo data / wipe households |
| `npm test` | Unit tests (cycles, money, CSV parsing, audit sanitization) |
| `npm run typecheck` | TypeScript check |

## Architecture

- **Next.js App Router + TypeScript + Tailwind v4** — Server Components for data, Server Actions for mutations.
- **PostgreSQL + Drizzle ORM** — integer cents for money, `timestamptz` UTC for all timestamps, displayed in the household's IANA timezone.
- **Service layer** (`src/services/`) — all mutations call `requireAuth()` (via `src/app/actions.ts`), scope queries to the authenticated household, and write audit events atomically.
- **Auth** — scrypt password hashing, DB-backed sessions, httpOnly `SameSite=Lax` cookies, two-member invite-only households.
