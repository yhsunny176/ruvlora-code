ALTER TABLE "media_assets" ADD COLUMN "status" varchar(16) DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "batch_id" uuid;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "client_id" varchar(64);--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "original_size_bytes" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "original_mime" varchar(50);--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "encode_quality" smallint;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "master_url" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "master_key" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "master_width" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "master_height" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "master_size_bytes" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_media_assets_batch_client" ON "media_assets" USING btree ("batch_id","client_id");--> statement-breakpoint
CREATE INDEX "idx_media_assets_status_created" ON "media_assets" USING btree ("status","created_at");