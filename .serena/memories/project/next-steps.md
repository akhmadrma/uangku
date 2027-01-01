# Uangku — Next Session Entry Point

## State (end of session 2, 2027-01-01)
Auth+DB+Wallet+Category+Transactions+Layout done. Budget & Recap = last remaining phase. User will commit + push manually after this session.

## Verified working (session 2)
- `bun run build` ✓ (all phases)
- Session guard: root beforeLoad → getSession, redirect /login if unauthed, redirect /wallets if authed on /login ✓
- Routes: / /login /wallets /wallets/new /wallets/$walletId/edit /categories /categories/new /categories/$categoryId/edit /transactions /transactions/new /transactions/$transactionId/edit /budgets (placeholder) /analytics (placeholder) ✓
- Migrations: 0000 (initial) + 0001 (categoryId NOT NULL, transfer wajib kategori) + 0002 (categories.type column) applied ✓

## What was built this session

### Session helpers (src/lib/session.ts)
- `getSession` server fn — returns session or null
- `ensureSession` server fn — throws "Unauthorized" if no session
- Pattern: `auth.api.getSession({ headers: getRequestHeaders() })`

### Wallet CRUD (src/server/wallets.ts + src/routes/wallets/)
- listWallets, getWallet, createWallet, updateWallet, deleteWallet
- Zod validation: type enum (card|credit|e_money), amount int >= 0
- Composite FK ownership (userId scoped)

### Category CRUD (src/server/categories.ts + src/routes/categories/)
- listCategories (filter by type/includeArchived), getCategory, createCategory, updateCategory, archiveCategory
- `type` column: income|expense|transfer — DB CHECK constraint, NOT NULL
- Subcategory wajib same type as parent (service rule)
- System category "Biaya Admin" (code: admin_fee, type: expense) — auto-seeded via ensureSystemCategories
- Archive = soft delete (set archivedAt), history utuh

### Transactions & Transfers (src/server/transactions.ts + src/routes/transactions/)
- listTransactions (excludes fee rows via transferId IS NULL), getTransaction (includes fee)
- createTransaction: zod discriminatedUnion by type (income/expense vs transfer)
- Transfer+fee = atomic in db.transaction — fee row: type=expense, categoryId=admin_fee, transferId=self-ref
- updateTransaction: upsert fee (insert/update/delete based on feeAmount presence)
- deleteTransaction: CASCADE handles fee via transferId FK
- validateWallets (inArray), validateCategory (type must match txType), checkDate (occurredOn >= wallet.initialBalanceDate)
- Transfer wajib categoryId (DB CHECK constraint changed in migration 0001)
- Transaction type cannot change on edit (service rule)

### Layout (src/components/app-layout.tsx)
- Bottom bar (mobile, md:hidden): Transaksi, Dompet, Budget — fixed bottom, active state
- Sidebar (desktop, hidden md:flex): Transaksi, Dompet, Budget, Analitik — w-60, "soon" badge
- Root route wraps AppLayout around all routes except /login
- Placeholder routes: /budgets, /analytics (soon pages)

## Next steps

### Budget & Recap (LAST phase)
- Budget: limit per parent category per calendar month (month_start = day 1)
- Budget only on parent category (parentId null) — service rule
- Monthly recap: aggregate from transactions (no pre-computed totals)
- Pemakaian budget = SUM(expense) per parent category (fee rows counted automatically via admin_fee category)
- Budget CRUD: set/edit limit per category per month
- Recap page: monthly income/expense totals + per-category breakdown

### Optional polish (post-MVP)
- Transaction list: filter by wallet, date range, pagination
- Recap: charts/graphs (table first per MVP scope)
- Analytics page: real data (currently placeholder)

## Gotchas (accumulated)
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
- Zod v4: `.merge()` on discriminatedUnion fails with TypeError. Use `.extend()` on each variant instead.
- Drizzle raw `sql\`col = any(${array})\`` produces malformed params with postgres driver. Use `inArray()` from drizzle-orm.
- React useState must be declared BEFORE useMemo that references it (TDZ error).
- Mobile-first pattern: native `<select>` (iPhone picker), `window.confirm` for delete, `max-w-md mx-auto`, `h-12` tap targets, `text-base` inputs (no iOS zoom), `viewport-fit=cover`.
- Ponytail mode active: zero shadcn components added (select/sheet/dialog skipped). Native HTML elements used throughout.