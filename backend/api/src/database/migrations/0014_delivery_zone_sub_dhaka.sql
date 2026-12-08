-- Delivery charges: Inside Dhaka 70, Outside Dhaka 120, and a new Sub Dhaka zone at 100
-- (Savar, Keraniganj, Dhamrai, Dohar, Nawabganj, Gazipur, Narayanganj). Data only.
UPDATE "delivery_zones" SET "charge" = '70.00', "coverage_areas" = 'Dhaka city' WHERE "name" ~* '^\s*inside\s+dhaka\s*$';--> statement-breakpoint
UPDATE "delivery_zones" SET "charge" = '120.00', "coverage_areas" = 'All other districts across Bangladesh' WHERE "name" ~* '^\s*outside\s+dhaka\s*$';--> statement-breakpoint
INSERT INTO "delivery_zones" ("name", "charge", "coverage_areas", "estimated_delivery_days", "is_active")
SELECT 'Sub Dhaka', '100.00', 'Savar, Keraniganj, Dhamrai, Dohar, Nawabganj, Gazipur and Narayanganj', '1-2 Days', true
WHERE NOT EXISTS (SELECT 1 FROM "delivery_zones" WHERE "name" ~* '^\s*sub[\s-]*dhaka\s*$');
