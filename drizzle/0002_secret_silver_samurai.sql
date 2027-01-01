ALTER TABLE "categories" ADD COLUMN "type" text;--> statement-breakpoint
UPDATE "categories" SET "type" = 'expense' WHERE "type" IS NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_type_allowed" CHECK ("categories"."type" in ('income', 'expense', 'transfer'));