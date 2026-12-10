CREATE TABLE "customer_profile_addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"label" varchar(40),
	"district" varchar(100) NOT NULL,
	"city" varchar(100) NOT NULL,
	"address" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer_profile_addresses" ADD CONSTRAINT "customer_profile_addresses_profile_id_customer_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."customer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_customer_profile_addresses_profile" ON "customer_profile_addresses" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customer_profile_addresses_one_default" ON "customer_profile_addresses" USING btree ("profile_id") WHERE "customer_profile_addresses"."is_default";