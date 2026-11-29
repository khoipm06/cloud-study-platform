CREATE TABLE "tutor_deletions" (
	"kind" text NOT NULL,
	"id" text NOT NULL,
	"thread_id" text NOT NULL,
	CONSTRAINT "tutor_deletions_kind_id_pk" PRIMARY KEY("kind","id"),
	CONSTRAINT "tutor_deletion_kind" CHECK ("tutor_deletions"."kind" IN ('THREAD','DOCUMENT'))
);
--> statement-breakpoint
CREATE TABLE "tutor_message_sources" (
	"message_id" text PRIMARY KEY NOT NULL,
	"document_ids" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_topups" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"request_id" text NOT NULL,
	"amount_vnd" integer NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"created_at" text NOT NULL,
	"decided_at" text,
	"decided_by" text,
	"reason" text,
	CONSTRAINT "wallet_topup_amount" CHECK ("wallet_topups"."amount_vnd" BETWEEN 1 AND 1000000),
	CONSTRAINT "wallet_topup_decision" CHECK (
      ("wallet_topups"."status" = 'PENDING' AND "wallet_topups"."decided_at" IS NULL AND "wallet_topups"."decided_by" IS NULL AND "wallet_topups"."reason" IS NULL)
      OR ("wallet_topups"."status" IN ('APPROVED','REJECTED') AND "wallet_topups"."decided_at" IS NOT NULL AND "wallet_topups"."decided_by" <> "wallet_topups"."user_id" AND "wallet_topups"."decided_by" IS NOT NULL AND "wallet_topups"."reason" IS NOT NULL)
    )
);
--> statement-breakpoint
ALTER TABLE "email_tokens" DROP CONSTRAINT "email_token_purpose";--> statement-breakpoint
ALTER TABLE "tutor_message_sources" ADD CONSTRAINT "tutor_message_sources_message_id_tutor_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."tutor_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_topups" ADD CONSTRAINT "wallet_topups_user_id_members_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_topups" ADD CONSTRAINT "wallet_topups_decided_by_members_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tutor_deletions_thread" ON "tutor_deletions" USING btree ("thread_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_topup_request" ON "wallet_topups" USING btree ("user_id","request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_topup_pending_user" ON "wallet_topups" USING btree ("user_id") WHERE "wallet_topups"."status" = 'PENDING';--> statement-breakpoint
CREATE INDEX "wallet_topup_status_time" ON "wallet_topups" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "email_tokens" ADD CONSTRAINT "email_token_purpose" CHECK ("email_tokens"."purpose" IN ('VERIFY','RESET','LOGIN'));