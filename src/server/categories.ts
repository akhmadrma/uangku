import { createServerFn } from "@tanstack/react-start";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "#/db";
import { categories } from "#/db/schema";
import { ensureSession } from "#/lib/session";

export type Category = {
  id: string;
  name: string;
  type: "income" | "expense" | "transfer";
  parentId: string | null;
  code: string | null;
  archivedAt: string | null;
  createdAt: string;
};

const CATEGORY_TYPES = ["income", "expense", "transfer"] as const;

const categoryInput = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(CATEGORY_TYPES),
  parentId: z.string().nullable().optional(),
});

export const listCategories = createServerFn({ method: "GET" })
  .validator(z.object({ includeArchived: z.boolean().optional(), type: z.enum(CATEGORY_TYPES).optional() }).optional())
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const conditions = [eq(categories.userId, session.user.id)];
    if (!data?.includeArchived) {
      conditions.push(isNull(categories.archivedAt));
    }
    if (data?.type) {
      conditions.push(eq(categories.type, data.type));
    }

    const rows = await db
      .select({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        parentId: categories.parentId,
        code: categories.code,
        archivedAt: categories.archivedAt,
        createdAt: categories.createdAt,
      })
      .from(categories)
      .where(and(...conditions))
      .orderBy(categories.createdAt);

    return rows as Category[];
  });

export const getCategory = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();
    const row = await db
      .select({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        parentId: categories.parentId,
        code: categories.code,
        archivedAt: categories.archivedAt,
        createdAt: categories.createdAt,
      })
      .from(categories)
      .where(and(eq(categories.id, data.id), eq(categories.userId, session.user.id)))
      .limit(1);

    if (row.length === 0) throw new Error("Category not found");
    return row[0] as Category;
  });

export const createCategory = createServerFn({ method: "POST" })
  .validator(categoryInput)
  .handler(async ({ data }) => {
    const session = await ensureSession();

    if (data.parentId) {
      const [parent] = await db
        .select({ id: categories.id, parentId: categories.parentId, type: categories.type })
        .from(categories)
        .where(and(eq(categories.id, data.parentId), eq(categories.userId, session.user.id)))
        .limit(1);

      if (!parent) throw new Error("Parent category not found");
      if (parent.parentId !== null) throw new Error("Max 2 levels: parent already has a parent");
      if (parent.type !== data.type) throw new Error("Subcategory type must match parent type");
    }

    const [row] = await db
      .insert(categories)
      .values({
        userId: session.user.id,
        name: data.name,
        type: data.type,
        parentId: data.parentId ?? null,
      })
      .returning({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        parentId: categories.parentId,
        code: categories.code,
        archivedAt: categories.archivedAt,
        createdAt: categories.createdAt,
      });

    return row as Category;
  });

export const updateCategory = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }).merge(categoryInput))
  .handler(async ({ data }) => {
    const session = await ensureSession();

    const [existing] = await db
      .select({ id: categories.id, parentId: categories.parentId, code: categories.code, type: categories.type })
      .from(categories)
      .where(and(eq(categories.id, data.id), eq(categories.userId, session.user.id)))
      .limit(1);

    if (!existing) throw new Error("Category not found");
    if (existing.code !== null) throw new Error("System category cannot be edited");

    if (data.parentId) {
      if (data.parentId === data.id) throw new Error("Category cannot be its own parent");

      const [parent] = await db
        .select({ id: categories.id, parentId: categories.parentId, type: categories.type })
        .from(categories)
        .where(and(eq(categories.id, data.parentId), eq(categories.userId, session.user.id)))
        .limit(1);

      if (!parent) throw new Error("Parent category not found");
      if (parent.parentId !== null) throw new Error("Max 2 levels: parent already has a parent");
      if (parent.type !== data.type) throw new Error("Subcategory type must match parent type");
    }

    const [row] = await db
      .update(categories)
      .set({
        name: data.name,
        type: data.type,
        parentId: data.parentId ?? null,
      })
      .where(and(eq(categories.id, data.id), eq(categories.userId, session.user.id)))
      .returning({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        parentId: categories.parentId,
        code: categories.code,
        archivedAt: categories.archivedAt,
        createdAt: categories.createdAt,
      });

    if (!row) throw new Error("Category not found");
    return row as Category;
  });

export const archiveCategory = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const session = await ensureSession();

    const [existing] = await db
      .select({ id: categories.id, code: categories.code })
      .from(categories)
      .where(and(eq(categories.id, data.id), eq(categories.userId, session.user.id)))
      .limit(1);

    if (!existing) throw new Error("Category not found");
    if (existing.code !== null) throw new Error("System category cannot be archived");

    const [row] = await db
      .update(categories)
      .set({ archivedAt: new Date() })
      .where(and(eq(categories.id, data.id), eq(categories.userId, session.user.id)))
      .returning({ id: categories.id });

    if (!row) throw new Error("Category not found");
    return { id: row.id };
  });

export const ensureSystemCategories = createServerFn({ method: "GET" }).handler(async () => {
  const session = await ensureSession();

  const [existing] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, session.user.id), eq(categories.code, "admin_fee")))
    .limit(1);

  if (existing) return { id: existing.id };

    const [row] = await db
      .insert(categories)
      .values({
        userId: session.user.id,
        name: "Biaya Admin",
        type: "expense",
        code: "admin_fee",
      })
      .returning({ id: categories.id });

  return { id: row.id };
});
