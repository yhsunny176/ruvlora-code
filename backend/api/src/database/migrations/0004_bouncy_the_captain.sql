CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"alt_text" varchar(255),
	"folder" varchar(50) DEFAULT 'products' NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"thumbnail_url" text NOT NULL,
	"card_url" text NOT NULL,
	"full_url" text NOT NULL,
	"thumbnail_key" text NOT NULL,
	"card_key" text NOT NULL,
	"full_key" text NOT NULL,
	"mime_type" varchar(50) DEFAULT 'image/webp' NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_media_assets_folder" ON "media_assets" USING btree ("folder");--> statement-breakpoint
CREATE INDEX "idx_media_assets_created_at" ON "media_assets" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_media_assets_display_name_trgm" ON "media_assets" USING gin ("display_name" gin_trgm_ops);