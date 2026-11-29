ALTER TABLE "products" ADD COLUMN "short_description" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "features" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "scent_family" varchar(60);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "sku_prefix" varchar(60);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "tags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "seasons" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "occasions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "longevity" varchar(40);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "sillage" varchar(40);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "perfumer" varchar(150);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "release_year" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "is_new_arrival" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "stock_status" varchar(30) DEFAULT 'in_stock' NOT NULL;