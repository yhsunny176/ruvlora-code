ALTER TABLE "orders" ADD COLUMN "delivery_district" varchar(100);--> statement-breakpoint
-- Backfill: Inside Dhaka orders are always in Dhaka district. Outside Dhaka orders stay NULL (unknown).
UPDATE "orders" SET "delivery_district" = 'Dhaka' FROM "delivery_zones" WHERE "orders"."delivery_zone_id" = "delivery_zones"."id" AND "delivery_zones"."name" ~* '^\s*inside\s+dhaka\s*$';
