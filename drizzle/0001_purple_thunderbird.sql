ALTER TABLE "transactions" DROP CONSTRAINT "transactions_transfer_shape";--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_entry_shape";--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "category_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_transfer_shape" CHECK (("transactions"."type" <> 'transfer' or ("transactions"."destination_wallet_id" is not null and "transactions"."destination_wallet_id" <> "transactions"."wallet_id" and "transactions"."category_id" is not null)));--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_entry_shape" CHECK ((case when "transactions"."transfer_id" is not null then true
            else ("transactions"."category_id" is not null and "transactions"."destination_wallet_id" is null)
            end));