CREATE TABLE "customer_addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"label" varchar(40),
	"district" varchar(100),
	"city" varchar(100),
	"address" text NOT NULL,
	"address_key" varchar(800) NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_phones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"phone" varchar(20) NOT NULL,
	"label" varchar(30),
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_phones_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_phones" ADD CONSTRAINT "customer_phones_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_customer_addresses_customer_id" ON "customer_addresses" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customer_addresses_key" ON "customer_addresses" USING btree ("customer_id","address_key");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customer_addresses_one_default" ON "customer_addresses" USING btree ("customer_id") WHERE "customer_addresses"."is_default";--> statement-breakpoint
CREATE INDEX "idx_customer_phones_customer_id" ON "customer_phones" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customer_phones_one_primary" ON "customer_phones" USING btree ("customer_id") WHERE "customer_phones"."is_primary";--> statement-breakpoint
-- Backfill (data). Customers' phones to the local 01… form where that is not already taken.
UPDATE "customers" c SET "phone" = regexp_replace(c."phone", '^\+?880', '0')
WHERE c."phone" ~ '^\+?880'
  AND NOT EXISTS (SELECT 1 FROM "customers" d WHERE d."phone" = regexp_replace(c."phone", '^\+?880', '0'));--> statement-breakpoint
-- Each customer's current phone becomes their primary number (a number already claimed is skipped).
INSERT INTO "customer_phones" ("customer_id", "phone", "is_primary", "created_at")
SELECT c."id", regexp_replace(c."phone", '^\+?880', '0'), true, c."created_at"
FROM "customers" c
ORDER BY c."created_at"
ON CONFLICT ("phone") DO NOTHING;--> statement-breakpoint
-- Saved addresses from past orders and the customer record; key = normalized district|area|address
-- (same rule as customerAddressKey in @ruvlora/shared).
INSERT INTO "customer_addresses" ("customer_id", "district", "city", "address", "address_key", "last_used_at", "created_at")
SELECT DISTINCT ON (src.customer_id, src.address_key)
  src.customer_id, src.district, src.city, src.address, src.address_key, src.used_at, src.used_at
FROM (
  SELECT o."customer_id" AS customer_id, o."delivery_district" AS district, o."delivery_city" AS city,
    o."delivery_address" AS address, o."created_at" AS used_at,
    btrim(regexp_replace(lower(coalesce(o."delivery_district", '')), '[ \t\r\n\f\v,.;:/#-]+', ' ', 'g')) || '|' ||
    btrim(regexp_replace(lower(coalesce(o."delivery_city", '')), '[ \t\r\n\f\v,.;:/#-]+', ' ', 'g')) || '|' ||
    btrim(regexp_replace(lower(o."delivery_address"), '[ \t\r\n\f\v,.;:/#-]+', ' ', 'g')) AS address_key
  FROM "orders" o
  WHERE btrim(o."delivery_address") <> ''
  UNION ALL
  SELECT c."id", NULL, c."default_city", c."default_address", c."created_at",
    '|' || btrim(regexp_replace(lower(coalesce(c."default_city", '')), '[ \t\r\n\f\v,.;:/#-]+', ' ', 'g')) || '|' ||
    btrim(regexp_replace(lower(c."default_address"), '[ \t\r\n\f\v,.;:/#-]+', ' ', 'g'))
  FROM "customers" c
  WHERE c."default_address" IS NOT NULL AND btrim(c."default_address") <> ''
    AND NOT EXISTS (SELECT 1 FROM "orders" o WHERE o."customer_id" = c."id")
) src
ORDER BY src.customer_id, src.address_key, src.used_at DESC
ON CONFLICT ("customer_id", "address_key") DO NOTHING;--> statement-breakpoint
-- The most recently used address is each customer's default.
UPDATE "customer_addresses" a SET "is_default" = true
WHERE a."id" IN (
  SELECT DISTINCT ON ("customer_id") "id" FROM "customer_addresses"
  ORDER BY "customer_id", "last_used_at" DESC NULLS LAST, "created_at" DESC
);
