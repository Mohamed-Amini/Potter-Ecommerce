CREATE TYPE "public"."contact_kind" AS ENUM('general', 'custom_order');--> statement-breakpoint
ALTER TABLE "contact_messages" ALTER COLUMN "name" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "contact_messages" ADD COLUMN "phone" varchar(16);--> statement-breakpoint
ALTER TABLE "contact_messages" ADD COLUMN "telegram" varchar(32);--> statement-breakpoint
ALTER TABLE "contact_messages" ADD COLUMN "kind" "contact_kind" DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_messages" ADD COLUMN "language" "order_language" DEFAULT 'ru' NOT NULL;