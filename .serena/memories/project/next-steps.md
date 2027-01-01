# Uangku — Next Session Entry Point

## State (end of auth+db session, 2027-01-01)
DB schema migrated + live. Auth (Better Auth email+password) configured + verified. Login page live at /login. shadcn/ui set up. Changes NOT committed to git yet.

## Verified working
- `bun run build` ✓
- `bun run dev` → HTTP 200 on /, /login, /api/auth/ok ✓
- DB: 8 tables live in uangku-db (user/session/account/verification/wallets/categories/transactions/budgets)
- Seeder: `OWNER_EMAIL=x OWNER_NAME=y OWNER_PASSWORD=z bun run seed` → inserts user + credential account (idempotent) ✓
- Login: POST /api/auth/sign-in/email with seeded creds → HTTP 200, session cookie set ✓
- Sign-up blocked: POST /api/auth/sign-up/email → EMAIL_PASSWORD_SIGN_UP_DISABLED ✓
- Constraint tests: zero amount, transfer-to-self, duplicate fee → all rejected by DB CHECKs ✓

## Before next session
1. User fills `.env`: OWNER_EMAIL, OWNER_NAME, OWNER_PASSWORD, BETTER_AUTH_SECRET (`openssl rand -base64 32`)
2. Run `bun run seed` to create the account
3. Commit all changes to git (user pushes manually — SSH passphrase)

## Next steps (per docs implementation order)
Auth done → **wallet and initial balance** (next) → transactions and transfers → budget and recap

### Wallet and initial balance (next feature)
- Wallet CRUD: name, type (card/credit/e_money — validated in service), initial_balance, initial_balance_date
- Category CRUD: max 2 levels (parent/child), archive without history rewrite, system category "Biaya Admin" (code: admin_fee)
- Service-layer validation: wallet type allowed values, category max 2 levels, budget only on parent category
- Session guard on data routes: check session server-side, redirect to /login if unauthenticated
- Rules still in service (not DB): tx date >= wallet initial_balance_date, budget only on parent cat, category max 2 levels

### Transactions and transfers (after wallet)
- Transaction CRUD: income/expense/transfer + fee row (linked via transfer_id CASCADE)
- Transfer = one atomic operation (insert transfer + fee in single db.transaction)
- Fee = expense row in admin_fee category, wallet = transfer source
- Edit/delete transfer → upsert/delete fee in same operation

### Budget and recap (last)
- Budget: limit per parent category per calendar month (month_start = day 1)
- Monthly recap: aggregate from transactions (no pre-computed totals)
- Pemakaian budget = SUM(expense) per parent category (fee rows counted automatically)

## Gotchas
- Serena project activated: 'uangku' (path /home/rma/Documents/Code/uangku)
- Container name is `postgrest-dev` (typo'd, intentional per user) — do NOT "fix" without asking
- mise postgres binary unused (Docker instead) — consider removing from mise.toml
- Agent can't git push (SSH passphrase); user pushes manually
- TanStack scaffold: routeTree.gen.ts generated — don't hand-edit
- `postgres` v4 package uses default export (`import postgres from "postgres"`), NOT named export
- Drizzle composite FK requires `unique()` constraint (not `uniqueIndex`) so it exists before ALTER TABLE ADD FK in generated migration
- shadcn init NOT run (manual setup) — components.json exists for future `npx shadcn add` if needed
- `authClient` lives in `#/lib/auth-client` (not `#/lib/auth` — that's server config)
- Better Auth `hashPassword` exported from `better-auth/crypto`