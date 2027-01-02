CREATE TABLE "pickup_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"capacity" integer NOT NULL,
	"reserved_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pickup_slots_end_after_start" CHECK ("pickup_slots"."ends_at" > "pickup_slots"."starts_at"),
	CONSTRAINT "pickup_slots_capacity_positive" CHECK ("pickup_slots"."capacity" > 0),
	CONSTRAINT "pickup_slots_reserved_within_capacity" CHECK ("pickup_slots"."reserved_count" >= 0 and "pickup_slots"."reserved_count" <= "pickup_slots"."capacity")
);
--> statement-breakpoint
ALTER TABLE "order_requests" ADD COLUMN "pickup_slot_id" uuid;--> statement-breakpoint
ALTER TABLE "order_requests" ADD CONSTRAINT "order_requests_pickup_slot_id_pickup_slots_id_fk" FOREIGN KEY ("pickup_slot_id") REFERENCES "public"."pickup_slots"("id") ON DELETE no action ON UPDATE no action;