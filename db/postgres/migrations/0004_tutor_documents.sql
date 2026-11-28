CREATE TABLE "tutor_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"thread_id" text NOT NULL,
	"name" text NOT NULL,
	"content" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tutor_documents" ADD CONSTRAINT "tutor_documents_thread_id_tutor_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."tutor_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tutor_documents_thread" ON "tutor_documents" USING btree ("thread_id");