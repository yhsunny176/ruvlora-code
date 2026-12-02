ALTER TABLE "order_items" ADD COLUMN "variant_label" varchar(60);--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "original_unit_price" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "source" varchar(20) DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "created_by_admin_id" uuid;