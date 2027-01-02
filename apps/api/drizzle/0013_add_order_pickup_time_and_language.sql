CREATE TYPE "public"."order_language" AS ENUM('en', 'ru');--> statement-breakpoint
ALTER TABLE "order_requests" ADD COLUMN "pickup_time" varchar(120);--> statement-breakpoint
ALTER TABLE "order_requests" ADD COLUMN "language" "order_language" DEFAULT 'ru' NOT NULL;--> statement-breakpoint
ALTER TABLE "order_requests" ADD CONSTRAINT "order_requests_pickup_time_not_blank" CHECK ("order_requests"."pickup_time" is null or btrim("order_requests"."pickup_time") <> '');