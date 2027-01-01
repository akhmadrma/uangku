import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Better Auth core tables (postgres, default singular names).
// Field names/types follow @better-auth/cli generate output.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_userId_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("account_userId_idx").on(t.userId),
    uniqueIndex("account_user_provider_key").on(t.userId, t.providerId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// Domain tables.
// Money values: bigint, whole IDR rupiah (no cents). Dates: calendar dates.
// ---------------------------------------------------------------------------

export const wallets = pgTable(
  "wallets",
  {
    id: text("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Valid values (card | credit | e_money) enforced by the service layer. */
    type: text("type").notNull(),
    /** Balance/debt snapshot when the wallet was added, whole IDR. Not part of recap. */
    initialBalance: bigint("initial_balance", { mode: "number" })
      .notNull()
      .default(0),
    /** Date the initial balance applies from. Transactions before it are rejected by the service. */
    initialBalanceDate: date("initial_balance_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("wallets_user_id_name_key").on(t.userId, t.name),
    // composite FK target: must be a constraint (not an index) so it exists
    // before ALTER TABLE ... ADD FOREIGN KEY in generated migrations
    unique("wallets_id_user_id_key").on(t.id, t.userId),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: text("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** income | expense | transfer — determines which transaction types can use this category. */
    type: text("type").notNull(),
    /** Null = top-level. Max two levels enforced by the service. */
    parentId: text("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "restrict",
    }),
    /** Stable code for system categories (e.g. 'admin_fee'). Null for user categories. */
    code: text("code"),
    /** Null = active. Archiving never touches history. */
    archivedAt: timestamp("archived_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    check(
      "categories_type_allowed",
      sql`${t.type} in ('income', 'expense', 'transfer')`,
    ),
    uniqueIndex("categories_user_id_name_key").on(t.userId, t.name),
    unique("categories_id_user_id_key").on(t.id, t.userId),
    uniqueIndex("categories_user_id_code_key").on(t.userId, t.code),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: text("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** income | expense | transfer */
    type: text("type").notNull(),
    /** Money leaves this wallet (expense/transfer source; fee row: transfer's source wallet). */
    walletId: text("wallet_id").notNull(),
    /** Transfer destination only; null otherwise. */
    destinationWalletId: text("destination_wallet_id"),
    /** Required for all types. Fee rows: the 'admin_fee' category. */
    categoryId: text("category_id").notNull(),
    /** Transfer amount = what lands in the destination wallet, whole IDR. */
    amount: bigint("amount", { mode: "number" }).notNull(),
    /** Fee rows only: the transfer this fee belongs to. */
    transferId: text("transfer_id").references((): AnyPgColumn => transactions.id, {
      onDelete: "cascade",
    }),
    occurredOn: date("occurred_on").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    check(
      "transactions_type_allowed",
      sql`${t.type} in ('income', 'expense', 'transfer')`,
    ),
    check("transactions_amount_positive", sql`${t.amount} > 0`),
    // transfer: destination set, different from source, category required
    check(
      "transactions_transfer_shape",
      sql`(${t.type} <> 'transfer' or (${t.destinationWalletId} is not null and ${t.destinationWalletId} <> ${t.walletId} and ${t.categoryId} is not null))`,
    ),
    // income/expense standalone rows: category set, no destination; fee rows
    // (expense with transfer_id) are excluded — they carry no destination rules
    check(
      "transactions_entry_shape",
      sql`(case when ${t.transferId} is not null then true
            else (${t.categoryId} is not null and ${t.destinationWalletId} is null)
            end)`,
    ),
    // fee row: expense linked to a transfer, no destination
    check(
      "transactions_fee_shape",
      sql`(${t.transferId} is null or (${t.type} = 'expense' and ${t.destinationWalletId} is null))`,
    ),
    // at most one fee row per transfer (nulls distinct, so regular rows unaffected)
    uniqueIndex("transactions_transfer_fee_key").on(t.transferId),
    // ownership: wallet/destination/category must belong to the same user
    foreignKey({
      name: "transactions_wallet_fkey",
      columns: [t.walletId, t.userId],
      foreignColumns: [wallets.id, wallets.userId],
    }),
    foreignKey({
      name: "transactions_destination_wallet_fkey",
      columns: [t.destinationWalletId, t.userId],
      foreignColumns: [wallets.id, wallets.userId],
    }),
    foreignKey({
      name: "transactions_category_fkey",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }),
    index("transactions_user_occurred_idx").on(t.userId, t.occurredOn),
    index("transactions_wallet_idx").on(t.walletId),
    index("transactions_user_category_idx").on(t.userId, t.categoryId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: text("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Top-level category (parent_id null, same user) — parent check by the service. */
    categoryId: text("category_id").notNull(),
    /** First day of the calendar month. */
    monthStart: date("month_start").notNull(),
    limitAmount: bigint("limit_amount", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("budgets_user_category_month_key").on(
      t.userId,
      t.categoryId,
      t.monthStart,
    ),
    check("budgets_limit_positive", sql`${t.limitAmount} > 0`),
    check("budgets_month_day_one", sql`extract(day from ${t.monthStart}) = 1`),
    foreignKey({
      name: "budgets_category_fkey",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }),
  ],
);

// ---------------------------------------------------------------------------
// Relations (for drizzle relational queries)
// ---------------------------------------------------------------------------

export const userRelations = relations(user, ({ many }) => ({
  wallets: many(wallets),
  categories: many(categories),
  transactions: many(transactions),
  budgets: many(budgets),
}));

export const walletRelations = relations(wallets, ({ one, many }) => ({
  user: one(user, { fields: [wallets.userId], references: [user.id] }),
  sourceTransactions: many(transactions, {
    relationName: "transaction_source_wallet",
  }),
  destinationTransactions: many(transactions, {
    relationName: "transaction_destination_wallet",
  }),
}));

export const categoryRelations = relations(categories, ({ one, many }) => ({
  user: one(user, { fields: [categories.userId], references: [user.id] }),
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: "category_parent",
  }),
  children: many(categories, { relationName: "category_parent" }),
  transactions: many(transactions),
  budgets: many(budgets),
}));

export const transactionRelations = relations(transactions, ({ one, many }) => ({
  user: one(user, { fields: [transactions.userId], references: [user.id] }),
  wallet: one(wallets, {
    fields: [transactions.walletId, transactions.userId],
    references: [wallets.id, wallets.userId],
    relationName: "transaction_source_wallet",
  }),
  destinationWallet: one(wallets, {
    fields: [transactions.destinationWalletId, transactions.userId],
    references: [wallets.id, wallets.userId],
    relationName: "transaction_destination_wallet",
  }),
  category: one(categories, {
    fields: [transactions.categoryId, transactions.userId],
    references: [categories.id, categories.userId],
  }),
  transfer: one(transactions, {
    fields: [transactions.transferId],
    references: [transactions.id],
    relationName: "transaction_fee",
  }),
  feeRows: many(transactions, { relationName: "transaction_fee" }),
}));

export const budgetRelations = relations(budgets, ({ one }) => ({
  user: one(user, { fields: [budgets.userId], references: [user.id] }),
  category: one(categories, {
    fields: [budgets.categoryId, budgets.userId],
    references: [categories.id, categories.userId],
  }),
}));
