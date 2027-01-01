import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "#/db";
import { wallets, categories, transactions } from "#/db/schema";
import { ensureSession } from "#/lib/session";

export type Transaction = {
  id: string;
  type: "income" | "expense" | "transfer";
  walletId: string;
  walletName: string;
  destinationWalletId: string | null;
  destinationWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  amount: number;
  feeAmount: number | null;
  occurredOn: string;
  note: string | null;
  createdAt: string;
};

const txBase = z.object({
  amount: z.number().int().positive(),
  occurredOn: z.string().min(1),
  note: z.string().max(500).optional(),
});

const incomeExpenseInput = txBase.extend({
  type: z.enum(["income", "expense"]),
  walletId: z.string().min(1),
  categoryId: z.string().min(1),
  destinationWalletId: z.null().optional(),
  feeAmount: z.null().optional(),
});

const transferInput = txBase.extend({
  type: z.literal("transfer"),
  walletId: z.string().min(1),
  destinationWalletId: z.string().min(1),
  categoryId: z.string().min(1),
  feeAmount: z.number().int().min(0).optional(),
});

const transactionInput = z.discriminatedUnion("type", [incomeExpenseInput, transferInput]);

async function validateWallets(userId: string, walletIds: string[]) {
  const rows = await db
    .select({ id: wallets.id, initialBalanceDate: wallets.initialBalanceDate })
    .from(wallets)
    .where(and(eq(wallets.userId, userId), inArray(wallets.id, walletIds)));

  if (rows.length !== new Set(walletIds).size) throw new Error("Wallet not found");
  return new Map(rows.map((r) => [r.id, r.initialBalanceDate]));
}

async function validateCategory(userId: string, categoryId: string, txType: "income" | "expense" | "transfer") {
  const [row] = await db
    .select({ id: categories.id, type: categories.type, archivedAt: categories.archivedAt })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
    .limit(1);

  if (!row) throw new Error("Category not found");
  if (row.archivedAt) throw new Error("Category is archived");
  if (row.type !== txType) throw new Error(`Category type must be ${txType}`);
}

async function getAdminFeeCategory(userId: string): Promise<string> {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.code, "admin_fee")))
    .limit(1);

  if (!row) throw new Error("System category admin_fee not found. Open /categories first.");
  return row.id;
}

function checkDate(occurredOn: string, initialBalanceDate: string | null, walletLabel: string) {
  if (initialBalanceDate && occurredOn < initialBalanceDate) {
    throw new Error(`Tanggal transaksi sebelum tanggal saldo awal dompet ${walletLabel}`);
  }
}

export const listTransactions = createServerFn({ method: "GET" }).handler(async () => {
  const session = await ensureSession();

  const rows = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      walletId: transactions.walletId,
      walletName: wallets.name,
      destinationWalletId: transactions.destinationWalletId,
      destinationWalletName: sql<string>`dw.name`,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      amount: transactions.amount,
      occurredOn: transactions.occurredOn,
      note: transactions.note,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .leftJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(sql`${wallets} as dw`, eq(transactions.destinationWalletId, sql`dw.id`))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, session.user.id), isNull(transactions.transferId)))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt));

  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return [] as Transaction[];

  const fees = await db
    .select({ transferId: transactions.transferId, amount: transactions.amount })
    .from(transactions)
    .where(and(eq(transactions.userId, session.user.id), inArray(transactions.transferId, ids)));

  const feeMap = new Map(fees.map((f) => [f.transferId!, f.amount]));

  return rows.map((r) => ({
    ...r,
    destinationWalletName: r.destinationWalletName ?? null,
    categoryName: r.categoryName ?? null,
    feeAmount: feeMap.get(r.id) ?? null,
  })) as Transaction[];
});

export const getTransaction = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();

    const [row] = await db
      .select({
        id: transactions.id,
        type: transactions.type,
        walletId: transactions.walletId,
        walletName: wallets.name,
        destinationWalletId: transactions.destinationWalletId,
        destinationWalletName: sql<string>`dw.name`,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        amount: transactions.amount,
        occurredOn: transactions.occurredOn,
        note: transactions.note,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .leftJoin(wallets, eq(transactions.walletId, wallets.id))
      .leftJoin(sql`${wallets} as dw`, eq(transactions.destinationWalletId, sql`dw.id`))
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(and(eq(transactions.id, data.id), eq(transactions.userId, session.user.id)))
      .limit(1);

    if (!row) throw new Error("Transaction not found");

    let feeAmount: number | null = null;
    if (row.type === "transfer") {
      const [fee] = await db
        .select({ amount: transactions.amount })
        .from(transactions)
        .where(and(eq(transactions.transferId, data.id), eq(transactions.userId, session.user.id)))
        .limit(1);
      feeAmount = fee?.amount ?? null;
    }

    return {
      ...row,
      destinationWalletName: row.destinationWalletName ?? null,
      categoryName: row.categoryName ?? null,
      feeAmount,
    } as Transaction;
  });

export const createTransaction = createServerFn({ method: "POST" })
  .validator(transactionInput)
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const userId = session.user.id;

    if (data.type === "transfer") {
      if (data.walletId === data.destinationWalletId) {
        throw new Error("Wallet sumber dan tujuan tidak boleh sama");
      }

      await validateCategory(userId, data.categoryId, "transfer");
      const walletDates = await validateWallets(userId, [data.walletId, data.destinationWalletId]);
      checkDate(data.occurredOn, walletDates.get(data.walletId) ?? null, "sumber");
      checkDate(data.occurredOn, walletDates.get(data.destinationWalletId) ?? null, "tujuan");

      const hasFee = data.feeAmount !== undefined && data.feeAmount > 0;

      return await db.transaction(async (tx) => {
        const [transfer] = await tx
          .insert(transactions)
          .values({
            userId,
            type: "transfer",
            walletId: data.walletId,
            destinationWalletId: data.destinationWalletId,
            categoryId: data.categoryId,
            amount: data.amount,
            occurredOn: data.occurredOn,
            note: data.note ?? null,
          })
          .returning({ id: transactions.id });

        if (hasFee) {
          const adminFeeCatId = await getAdminFeeCategory(userId);
          await tx.insert(transactions).values({
            userId,
            type: "expense",
            walletId: data.walletId,
            categoryId: adminFeeCatId,
            amount: data.feeAmount!,
            transferId: transfer.id,
            occurredOn: data.occurredOn,
            note: "Biaya transfer",
          });
        }

        return { id: transfer.id };
      });
    }

    await validateWallets(userId, [data.walletId]);
    await validateCategory(userId, data.categoryId, data.type);

    const walletDates = await validateWallets(userId, [data.walletId]);
    checkDate(data.occurredOn, walletDates.get(data.walletId) ?? null, "");

    const [row] = await db
      .insert(transactions)
      .values({
        userId,
        type: data.type,
        walletId: data.walletId,
        categoryId: data.categoryId,
        amount: data.amount,
        occurredOn: data.occurredOn,
        note: data.note ?? null,
      })
      .returning({ id: transactions.id });

    return { id: row.id };
  });

const transactionInputWithId = z.discriminatedUnion("type", [
  incomeExpenseInput.extend({ id: z.string() }),
  transferInput.extend({ id: z.string() }),
]);

export const updateTransaction = createServerFn({ method: "POST" })
  .validator(transactionInputWithId)
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const userId = session.user.id;

    const [existing] = await db
      .select({ id: transactions.id, type: transactions.type })
      .from(transactions)
      .where(and(eq(transactions.id, data.id), eq(transactions.userId, userId)))
      .limit(1);

    if (!existing) throw new Error("Transaction not found");
    if (existing.type !== data.type) throw new Error("Cannot change transaction type");

    if (data.type === "transfer") {
      if (data.walletId === data.destinationWalletId) {
        throw new Error("Wallet sumber dan tujuan tidak boleh sama");
      }

      await validateCategory(userId, data.categoryId, "transfer");
      const walletDates = await validateWallets(userId, [data.walletId, data.destinationWalletId]);
      checkDate(data.occurredOn, walletDates.get(data.walletId) ?? null, "sumber");
      checkDate(data.occurredOn, walletDates.get(data.destinationWalletId) ?? null, "tujuan");

      const hasFee = data.feeAmount !== undefined && data.feeAmount > 0;

      return await db.transaction(async (tx) => {
        await tx
          .update(transactions)
          .set({
            walletId: data.walletId,
            destinationWalletId: data.destinationWalletId,
            categoryId: data.categoryId,
            amount: data.amount,
            occurredOn: data.occurredOn,
            note: data.note ?? null,
          })
          .where(and(eq(transactions.id, data.id), eq(transactions.userId, userId)));

        const [existingFee] = await tx
          .select({ id: transactions.id })
          .from(transactions)
          .where(and(eq(transactions.transferId, data.id), eq(transactions.userId, userId)))
          .limit(1);

        if (hasFee) {
          const adminFeeCatId = await getAdminFeeCategory(userId);
          if (existingFee) {
            await tx
              .update(transactions)
              .set({ amount: data.feeAmount!, walletId: data.walletId, categoryId: adminFeeCatId })
              .where(eq(transactions.id, existingFee.id));
          } else {
            await tx.insert(transactions).values({
              userId,
              type: "expense",
              walletId: data.walletId,
              categoryId: adminFeeCatId,
              amount: data.feeAmount!,
              transferId: data.id,
              occurredOn: data.occurredOn,
              note: "Biaya transfer",
            });
          }
        } else if (existingFee) {
          await tx.delete(transactions).where(eq(transactions.id, existingFee.id));
        }

        return { id: data.id };
      });
    }

    await validateWallets(userId, [data.walletId]);
    await validateCategory(userId, data.categoryId, data.type);

    const walletDates = await validateWallets(userId, [data.walletId]);
    checkDate(data.occurredOn, walletDates.get(data.walletId) ?? null, "");

    await db
      .update(transactions)
      .set({
        walletId: data.walletId,
        categoryId: data.categoryId,
        amount: data.amount,
        occurredOn: data.occurredOn,
        note: data.note ?? null,
      })
      .where(and(eq(transactions.id, data.id), eq(transactions.userId, userId)));

    return { id: data.id };
  });

export const deleteTransaction = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();

    const [row] = await db
      .delete(transactions)
      .where(and(eq(transactions.id, data.id), eq(transactions.userId, session.user.id)))
      .returning({ id: transactions.id });

    if (!row) throw new Error("Transaction not found");
    return { id: row.id };
  });
