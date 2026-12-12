CREATE TABLE "booking_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"ticket_tier_id" uuid NOT NULL,
	"tier_code" varchar(32) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_cents" integer NOT NULL,
	"subtotal_cents" integer NOT NULL,
	CONSTRAINT "booking_items_quantity_positive" CHECK ("booking_items"."quantity" > 0),
	CONSTRAINT "booking_items_unit_price_positive" CHECK ("booking_items"."unit_price_cents" > 0),
	CONSTRAINT "booking_items_subtotal_positive" CHECK ("booking_items"."subtotal_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_reference" varchar(32) NOT NULL,
	"concert_id" uuid NOT NULL,
	"mock_user_id" varchar(100) NOT NULL,
	"mock_user_name" varchar(150) NOT NULL,
	"mock_user_email" varchar(200) NOT NULL,
	"status" varchar(32) NOT NULL,
	"payment_status" varchar(32) NOT NULL,
	"total_cents" integer NOT NULL,
	"currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_booking_reference_unique" UNIQUE("booking_reference"),
	CONSTRAINT "bookings_total_positive" CHECK ("bookings"."total_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "concerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(200) NOT NULL,
	"artist" varchar(200) NOT NULL,
	"venue" varchar(200) NOT NULL,
	"city" varchar(120) NOT NULL,
	"country" varchar(120) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "concerts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" varchar(160) NOT NULL,
	"idempotency_key" varchar(128) NOT NULL,
	"request_hash" varchar(64) NOT NULL,
	"booking_id" uuid,
	"response_status" integer,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket_tiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concert_id" uuid NOT NULL,
	"tier_code" varchar(32) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text NOT NULL,
	"price_cents" integer NOT NULL,
	"total_quantity" integer NOT NULL,
	"available_quantity" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_tiers_price_positive" CHECK ("ticket_tiers"."price_cents" > 0),
	CONSTRAINT "ticket_tiers_total_non_negative" CHECK ("ticket_tiers"."total_quantity" >= 0),
	CONSTRAINT "ticket_tiers_available_bounds" CHECK ("ticket_tiers"."available_quantity" >= 0 AND "ticket_tiers"."available_quantity" <= "ticket_tiers"."total_quantity")
);
--> statement-breakpoint
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_ticket_tier_id_ticket_tiers_id_fk" FOREIGN KEY ("ticket_tier_id") REFERENCES "public"."ticket_tiers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_concert_id_concerts_id_fk" FOREIGN KEY ("concert_id") REFERENCES "public"."concerts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_tiers" ADD CONSTRAINT "ticket_tiers_concert_id_concerts_id_fk" FOREIGN KEY ("concert_id") REFERENCES "public"."concerts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_items_booking_tier_idx" ON "booking_items" USING btree ("booking_id","ticket_tier_id");--> statement-breakpoint
CREATE INDEX "booking_items_ticket_tier_id_idx" ON "booking_items" USING btree ("ticket_tier_id");--> statement-breakpoint
CREATE INDEX "bookings_concert_id_idx" ON "bookings" USING btree ("concert_id");--> statement-breakpoint
CREATE INDEX "bookings_mock_user_id_idx" ON "bookings" USING btree ("mock_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idempotency_keys_scope_key_idx" ON "idempotency_keys" USING btree ("scope","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_tiers_concert_tier_idx" ON "ticket_tiers" USING btree ("concert_id","tier_code");--> statement-breakpoint
CREATE INDEX "ticket_tiers_concert_id_idx" ON "ticket_tiers" USING btree ("concert_id");