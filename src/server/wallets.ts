import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "#/db";
import { wallets } from "#/db/schema";
import { ensureSession } from "#/lib/session";

const WALLET_TYPES = ["card", "credit", "e_money"] as const;

const walletInput = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(WALLET_TYPES),
  initialBalance: z.number().int().min(0),
  initialBalanceDate: z.string().optional(),
});

export type Wallet = {
  id: string;
  name: string;
  type: string;
  initialBalance: number;
  initialBalanceDate: string | null;
  createdAt: string;
};

export const listWallets = createServerFn({ method: "GET" }).handler(async () => {
  const session = await ensureSession();
  const rows = await db
    .select({
      id: wallets.id,
      name: wallets.name,
      type: wallets.type,
      initialBalance: wallets.initialBalance,
      initialBalanceDate: wallets.initialBalanceDate,
      createdAt: wallets.createdAt,
    })
    .from(wallets)
    .where(eq(wallets.userId, session.user.id))
    .orderBy(wallets.createdAt);

  return rows as Wallet[];
});

export const getWallet = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const row = await db
    .select({
      id: wallets.id,
      name: wallets.name,
      type: wallets.type,
      initialBalance: wallets.initialBalance,
      initialBalanceDate: wallets.initialBalanceDate,
      createdAt: wallets.createdAt,
    })
    .from(wallets)
    .where(and(eq(wallets.id, data.id), eq(wallets.userId, session.user.id)))
    .limit(1);

    if (row.length === 0) throw new Error("Wallet not found");
    return row[0] as Wallet;
  });

export const createWallet = createServerFn({ method: "POST" })
  .validator(walletInput)
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const [row] = await db
      .insert(wallets)
      .values({
        userId: session.user.id,
        name: data.name,
        type: data.type,
        initialBalance: data.initialBalance,
        initialBalanceDate: data.initialBalanceDate ?? null,
      })
      .returning({
        id: wallets.id,
        name: wallets.name,
        type: wallets.type,
        initialBalance: wallets.initialBalance,
        initialBalanceDate: wallets.initialBalanceDate,
        createdAt: wallets.createdAt,
      });

    return row as Wallet;
  });

export const updateWallet = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }).merge(walletInput))
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const [row] = await db
      .update(wallets)
      .set({
        name: data.name,
        type: data.type,
        initialBalance: data.initialBalance,
        initialBalanceDate: data.initialBalanceDate ?? null,
      })
      .where(and(eq(wallets.id, data.id), eq(wallets.userId, session.user.id)))
      .returning({
        id: wallets.id,
        name: wallets.name,
        type: wallets.type,
        initialBalance: wallets.initialBalance,
        initialBalanceDate: wallets.initialBalanceDate,
        createdAt: wallets.createdAt,
      });

    if (!row) throw new Error("Wallet not found");
    return row as Wallet;
  });

export const deleteWallet = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const [row] = await db
      .delete(wallets)
      .where(and(eq(wallets.id, data.id), eq(wallets.userId, session.user.id)))
      .returning({ id: wallets.id });

    if (!row) throw new Error("Wallet not found");
    return { id: row.id };
  });
