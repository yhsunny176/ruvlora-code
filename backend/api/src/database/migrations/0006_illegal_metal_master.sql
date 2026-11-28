ALTER TABLE "media_assets" ADD COLUMN "asset_role" varchar(40) DEFAULT 'gallery' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_media_assets_role" ON "media_assets" USING btree ("asset_role");