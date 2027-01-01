# Uangku — Project Context

## Overview
Personal finance web app (Indonesia). Hosted web app, browser-accessed, NOT PWA. Monolith: TanStack Start (React) frontend + server.

## Tech Stack (locked, from docs/Uangku Brainstorm.md)
- Runtime/PM: Bun (via mise, `latest` = 1.5.0)
- Framework: TanStack Start (React + Vite + Tailwind v4), TypeScript
- DB: PostgreSQL 18 (Docker, NOT the mise binary)
- ORM: Drizzle ORM + `postgres` driver; drizzle-kit for migrations
- Auth: Better Auth — single personal account, NO public registration; every page/data op must check session server-side

## Environment
- Repo: /home/rma/Documents/Code/uangku (git main, remote github.com:akhmadrma/uangku.git)
- mise.toml: bun latest, node 24, postgres 18.7 (postgres entry UNUSED — DB runs in Docker; candidate for removal)
- Docker container: `postgrest-dev` (user's exact spelling, likely meant "postgres-dev") postgres:18-alpine, port 5432, user postgres/postgres
- Database: `uangku-db` → `postgresql://postgres:postgres@localhost:5432/uangku-db`
- `.env` CREATED: DATABASE_URL, BETTER_AUTH_SECRET (placeholder — generate with `openssl rand -base64 32`), BETTER_AUTH_URL=http://localhost:3000, OWNER_EMAIL, OWNER_NAME, OWNER_PASSWORD (all empty — user fills)
- SSH key needs passphrase — agent cannot push; user pushes manually (`ssh-add ~/.ssh/id_ed25519` per session)
- Git history: local scaffold rebased onto GitHub "Initial commit" (LICENSE). Changes NOT committed yet.

## Project structure (post-session)
- Scripts: dev/build/preview/generate-routes + db:generate/db:migrate/db:studio/seed
- package name `uangku`, imports alias `#/*` and `@/*` both → `./src/*`
- Deps NOW include: class-variance-authority, clsx, tailwind-merge, lucide-react, tw-animate-css, @radix-ui/react-label, @radix-ui/react-slot, dotenv (all via bun add)
- No ESLint config yet. Tailwind v4 via @tailwindcss/vite + shadcn/ui (new-york style, neutral base, CSS variables)

### Files created this session
- `src/db/schema.ts` — Drizzle schema: 8 tables (user/session/account/verification + wallets/categories/transactions/budgets), composite FK ownership, fee self-ref CASCADE, CHECK constraints for tx shapes. wallet type is plain string (no DB CHECK — validated in service).
- `src/db/index.ts` — singleton postgres client + drizzle instance
- `drizzle.config.ts` — drizzle-kit config (dotenv, postgres dialect)
- `drizzle/0000_*.sql` — initial migration (applied to uangku-db, 8 tables live)
- `scripts/seed-user.ts` — idempotent seeder: insert user + credential account (hashPassword from better-auth/crypto), onConflictDoNothing
- `src/lib/auth.ts` — betterAuth config: drizzleAdapter (pg), emailAndPassword enabled + disableSignUp:true (no public registration), tanstackStartCookies plugin
- `src/lib/auth-client.ts` — createAuthClient() for React
- `src/lib/utils.ts` — cn() helper (clsx + tailwind-merge)
- `src/routes/api/auth/$.ts` — Better Auth handler (GET/POST)
- `src/routes/login.tsx` — login page (email+password form, authClient.signIn.email, loading/error states, redirect to /)
- `src/components/ui/` — shadcn components: button, input, label, card
- `components.json` — shadcn CLI config (new-york, neutral, lucide)
- `src/styles.css` — updated: shadcn CSS variables (oklch, @theme inline mapping for Tailwind v4)
- `__root.tsx` — title changed to "Uangku"

## MVP Scope (agreed, docs/Uangku Brainstorm.md)
- Multi-wallet: types Card, Credit (shows debt balance), E-money. Initial balance/debt NOT counted as income/expense.
- Daily transactions: amount, wallet, category, date (default today + last wallet), optional note. Create/edit.
- Dynamic categories: max 2 levels (Food → Street Food), tx can target parent, archive w/o history rewrite.
- Inter-wallet transfers: top-up e-money & credit card payment = transfer. Principal NOT in income/expense/budget. Transfer+fee = one atomic operation (stored/edited/deleted together).
- Monthly recap: calendar month, income/expense totals + per-category breakdown. Table first, charts later.
- Budget: optional limit per parent category per calendar month, no rollover. Subcategory spend reduces parent budget.
- Transfer fee (optional): destination gets transfer amount; source decreases amount+fee. Fee = expense from source in category "Biaya Admin", counts in recap + budget. No fee → no Biaya Admin expense.
- Credit card payment: CC spending adds debt once (expense on purchase date); payment reduces account balance + CC debt, does NOT recount spending as expense. Fee on payment = only extra expense.

## Implementation Order (docs)
Auth → wallet & initial balance → transactions & transfers → budget & recap.
Hermes Agent (next iteration) as optional input via same validation, not direct DB write. Telegram/monetization/offline sync/bank sync OUT of MVP.

## Decisions/Conventions
- caveman response style + ponytail full (lazy senior dev, minimal code)
- Git: user handles pushes (SSH passphrase interactive)
- Auth strategy: email+password only (Google/social provider removed). Single account, no registration. Seeder creates user+credential account.
- DB: wallet type NOT constrained at DB level (plain text) — validated in service layer per user request
- Fee as separate transaction row (not fee_amount column on transfer): transfer_id self-ref + ON DELETE CASCADE + unique (one fee per transfer). Fee is expense row with category admin_fee.
- Composite FK (wallet_id, user_id) / (category_id, user_id) for ownership — prevents cross-user references
- Money: bigint whole IDR rupiah (no cents/float)
- Dates: DATE for occurred_on/month_start, calendar month for recap/budget
- account table has uniqueIndex(userId, providerId) — prevents duplicate credential accounts
- shadcn/ui: new-york style, neutral base. Configured for Tailwind v4 with @theme inline CSS variable mapping.