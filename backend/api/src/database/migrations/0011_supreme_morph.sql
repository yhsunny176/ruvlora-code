ALTER TABLE "orders" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "deleted_by_admin_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_orders_deleted_at" ON "orders" USING btree ("deleted_at");