CREATE TABLE "wishlist_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_profile_id_customer_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."customer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_wishlist_items_profile_product" ON "wishlist_items" USING btree ("profile_id","product_id");--> statement-breakpoint
CREATE INDEX "idx_wishlist_items_product" ON "wishlist_items" USING btree ("product_id");--> statement-breakpoint
-- F-14: every public table keeps RLS on (zero policies = Supabase anon denied).
ALTER TABLE "wishlist_items" ENABLE ROW LEVEL SECURITY;
