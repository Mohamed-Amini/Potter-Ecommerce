ALTER TABLE "order_requests" ALTER COLUMN "items_total_minor" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "order_requests" ALTER COLUMN "agreed_total_minor" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "order_requests" ADD COLUMN "idempotency_key" varchar(128);--> statement-breakpoint
ALTER TABLE "order_requests" ADD COLUMN "idempotency_request_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "order_requests" ADD CONSTRAINT "order_requests_idempotency_key_unique" UNIQUE("idempotency_key");--> statement-breakpoint
ALTER TABLE "order_requests" ADD CONSTRAINT "order_requests_idempotency_pair" CHECK (("order_requests"."idempotency_key" is null) = ("order_requests"."idempotency_request_hash" is null));--> statement-breakpoint
ALTER TABLE "order_requests" ADD CONSTRAINT "order_requests_idempotency_key_not_blank" CHECK ("order_requests"."idempotency_key" is null or "order_requests"."idempotency_key" ~ '\S');