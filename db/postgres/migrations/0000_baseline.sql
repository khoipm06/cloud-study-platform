-- Equivalent application schema. ISO timestamps and JSON text preserve existing API contracts.
CREATE TABLE "active_attempts" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"attempt_id" text NOT NULL,
	PRIMARY KEY("user_id", "course_id")


);
CREATE TABLE "attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"snapshot" text NOT NULL,
	"answers" text DEFAULT '{}' NOT NULL,
	"score" double precision,
	"status" text DEFAULT 'IN_PROGRESS' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"submitted_at" text,
	"expires_at" text NOT NULL

);
CREATE TABLE "audit" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text NOT NULL,
	"action" text NOT NULL,
	"resource" text NOT NULL,
	"created_at" text NOT NULL
, "reason" text DEFAULT '' NOT NULL, "request_id" text);
CREATE TABLE "completions" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"created_at" text NOT NULL,
	PRIMARY KEY("user_id", "lesson_id")

);
CREATE TABLE "courses" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"level" text NOT NULL,
	"color" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"hidden" integer DEFAULT 0 NOT NULL,
	"quiz" text DEFAULT '[]' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL, "quiz_revision" integer DEFAULT 1 NOT NULL, "price_vnd" integer DEFAULT 0 NOT NULL
);
CREATE TABLE "enrollments" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"created_at" text NOT NULL, "last_lesson_id" text , "last_accessed_at" text, "completed_at" text,
	PRIMARY KEY("user_id", "course_id")

);
CREATE TABLE "lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"position" integer NOT NULL,
	"minutes" integer DEFAULT 10 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL, "type" text DEFAULT 'TEXT' NOT NULL, "video_url" text, "required" integer DEFAULT 1 NOT NULL
);
CREATE TABLE "materials" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" text NOT NULL,
	"object_key" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"created_at" text NOT NULL, "status" text DEFAULT 'READY' NOT NULL, "detached_at" text, "version" integer DEFAULT 1 NOT NULL
);
CREATE TABLE "members" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" text DEFAULT 'LEARNER' NOT NULL,
	"blocked" integer DEFAULT 0 NOT NULL,
	"goal" integer DEFAULT 5 NOT NULL,
	"created_at" text NOT NULL
, "bio" text DEFAULT '' NOT NULL, "is_mentor" integer DEFAULT 0 NOT NULL, "version" integer DEFAULT 1 NOT NULL, "dm_enabled" integer DEFAULT 1 NOT NULL);
CREATE TABLE "notes" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"body" text NOT NULL,
	"updated_at" text NOT NULL,
	PRIMARY KEY("user_id", "lesson_id")

);
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
CREATE TABLE "categories" (
	"name" text PRIMARY KEY NOT NULL,
	"normalized" text NOT NULL,
	"active" integer DEFAULT 1 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
CREATE TABLE "question_bank" (
	"course_id" text NOT NULL,
	"id" text NOT NULL,
	"data" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"archived" integer DEFAULT 0 NOT NULL,
	"updated_at" text NOT NULL,
	PRIMARY KEY("course_id", "id")
);
CREATE TABLE "quiz_revisions" (
	"course_id" text NOT NULL,
	"revision" integer NOT NULL,
	"questions" text NOT NULL,
	"created_at" text NOT NULL,
	PRIMARY KEY("course_id", "revision")
);
CREATE TABLE "retired_objects" (
	"object_key" text PRIMARY KEY NOT NULL,
	"delete_after" text NOT NULL
);
CREATE TABLE "discussion_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"deleted" integer DEFAULT 0 NOT NULL,
	"hidden" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL

);
CREATE TABLE "discussion_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"deleted" integer DEFAULT 0 NOT NULL,
	"hidden" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL

);
CREATE TABLE "discussion_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"resolution_reason" text,
	"reviewer_id" text,
	"reviewed_at" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL


);
CREATE TABLE "learning_goals" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"target_date" text NOT NULL,
	"weekly_minutes" integer NOT NULL,
	"timezone" text NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL

);
CREATE TABLE "learning_notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"kind" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link" text NOT NULL,
	"session_id" text,
	"post_id" text,
	"comment_id" text,
	"read_at" text,
	"invalidated" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL




);
CREATE TABLE "learning_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"timezone" text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL,
	"reminders_enabled" integer DEFAULT 1 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
CREATE TABLE "study_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"goal_id" text NOT NULL,
	"course_id" text NOT NULL,
	"lesson_id" text,
	"title" text NOT NULL,
	"starts_at" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"timezone" text NOT NULL,
	"reminder_minutes" integer DEFAULT 15 NOT NULL,
	"reminder_at" text NOT NULL,
	"status" text DEFAULT 'PLANNED' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL



);
CREATE TABLE "backups" (
	"id" text PRIMARY KEY NOT NULL,
	"created_by" text NOT NULL,
	"status" text NOT NULL,
	"object_key" text,
	"manifest_hash" text,
	"file_count" integer DEFAULT 0 NOT NULL,
	"record_count" integer DEFAULT 0 NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"completed_at" text
, "schema_version" integer DEFAULT 1 NOT NULL);
CREATE TABLE "course_quizzes" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"questions" text DEFAULT '[]' NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
CREATE TABLE "mentor_bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"slot_id" text NOT NULL,
	"mentor_id" text NOT NULL,
	"student_id" text NOT NULL,
	"goal" text NOT NULL,
	"status" text DEFAULT 'REQUESTED' NOT NULL,
	"expires_at" text NOT NULL,
	"meeting_url" text,
	"reason" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL


);
CREATE TABLE "mentor_feedback" (
	"booking_id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"mentor_id" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text NOT NULL,
	"created_at" text NOT NULL


);
CREATE TABLE "mentor_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"headline" text NOT NULL,
	"expertise" text NOT NULL,
	"biography" text NOT NULL,
	"timezone" text NOT NULL,
	"active" integer DEFAULT 1 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" text NOT NULL
);
CREATE TABLE "mentor_slots" (
	"id" text PRIMARY KEY NOT NULL,
	"mentor_id" text NOT NULL,
	"starts_at" text NOT NULL,
	"ends_at" text NOT NULL,
	"timezone" text NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL
);
CREATE TABLE "named_quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"quiz_id" text NOT NULL,
	"course_id" text NOT NULL,
	"user_id" text NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" text NOT NULL,
	"answers" text DEFAULT '{}' NOT NULL,
	"score" double precision,
	"status" text DEFAULT 'IN_PROGRESS' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"expires_at" text NOT NULL,
	"submitted_at" text


);
CREATE TABLE "named_quiz_revisions" (
	"quiz_id" text NOT NULL,
	"revision" integer NOT NULL,
	"questions" text NOT NULL,
	"created_at" text NOT NULL,
	PRIMARY KEY("quiz_id", "revision")
);
CREATE TABLE "operation_leases" (
	"key" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"expires_at" text NOT NULL
);
CREATE TABLE "operation_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"status" text NOT NULL,
	"summary" text NOT NULL,
	"created_at" text NOT NULL
);
CREATE TABLE "restore_previews" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"backup_id" text NOT NULL,
	"manifest_hash" text NOT NULL,
	"expires_at" text NOT NULL,
	"used" integer DEFAULT 0 NOT NULL

);
CREATE TABLE "lab_exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"instructions" text NOT NULL,
	"starter_code" text NOT NULL,
	"cases" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
CREATE TABLE "lab_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"lab_id" text NOT NULL,
	"course_id" text NOT NULL,
	"user_id" text NOT NULL,
	"lab_version" integer NOT NULL,
	"snapshot" text NOT NULL,
	"source_code" text NOT NULL,
	"tokens" text DEFAULT '[]' NOT NULL,
	"results" text DEFAULT '[]' NOT NULL,
	"status" text DEFAULT 'SUBMITTING' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"score" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"expires_at" text NOT NULL


);
CREATE TABLE "auth_accounts" (
	"user_id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"approved_by" text,
	"approved_at" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL
);
CREATE TABLE "auth_rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"expires_at" text NOT NULL
);
CREATE TABLE "auth_sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"credential_version" integer NOT NULL,
	"created_at" text NOT NULL,
	"expires_at" text NOT NULL
);
CREATE TABLE "certificates" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"learner_name" text NOT NULL,
	"course_title" text NOT NULL,
	"score" integer NOT NULL,
	"required_count" integer NOT NULL,
	"issued_at" text NOT NULL,
	"shared" integer DEFAULT 0 NOT NULL,
	"revoked_at" text,
	"revocation_reason" text,
	"version" integer DEFAULT 1 NOT NULL

);
CREATE TABLE "community_files" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"owner_id" text NOT NULL,
	"post_id" text,
	"message_id" text,
	"object_key" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reviewed_by" text,
	"review_reason" text DEFAULT '' NOT NULL,
	"scan_result" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"detached_at" text



);
CREATE TABLE "conversation_blocks" (
	"user_id" text NOT NULL,
	"blocked_user_id" text NOT NULL,
	"created_at" text NOT NULL,
	PRIMARY KEY("user_id", "blocked_user_id")

);
CREATE TABLE "conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"participant_a" text NOT NULL,
	"participant_b" text NOT NULL,
	"last_message_at" text NOT NULL,
	"created_at" text NOT NULL


);
CREATE TABLE "direct_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"sender_id" text NOT NULL,
	"body" text NOT NULL,
	"deleted" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"read_at" text

);
CREATE TABLE "auth_recovery_codes" (
	"user_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"used_at" text,
	PRIMARY KEY("user_id", "code_hash")
);
CREATE TABLE "push_deliveries" (
	"notification_id" text NOT NULL,
	"subscription_id" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" text NOT NULL,
	"last_status" integer,
	PRIMARY KEY("notification_id", "subscription_id")

);
CREATE TABLE "push_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"label" text NOT NULL,
	"created_at" text NOT NULL,
	"last_success_at" text,
	"last_status" integer,
	"test_after" text
);
CREATE TABLE "auth_email_verifications" (
	"user_id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"verified_at" text NOT NULL
);
CREATE TABLE "email_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email" text NOT NULL,
	"purpose" text NOT NULL,
	"credential_version" integer NOT NULL,
	"expires_at" text NOT NULL,
	"created_at" text NOT NULL,
	"used_at" text
	CONSTRAINT "email_token_purpose" CHECK("email_tokens"."purpose" IN ('VERIFY','RESET'))
);
CREATE TABLE "tutor_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"thread_id" text NOT NULL,
	"request_id" text NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"citations" text NOT NULL,
	"mode" text DEFAULT 'EXTRACTIVE_SEARCH' NOT NULL,
	"created_at" text NOT NULL
);
CREATE TABLE "tutor_threads" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL

);
CREATE TABLE "payment_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"amount" integer NOT NULL,
	"currency" text DEFAULT 'VND' NOT NULL,
	"provider" text DEFAULT 'SIMULATED' NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"provider_transaction" text,
	"response_code" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	"expires_at" text NOT NULL,
	"paid_at" text

);
CREATE TABLE "course_review_events" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"course_title" text NOT NULL,
	"owner_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL

	CONSTRAINT "review_event_kind" CHECK("course_review_events"."kind" IN ('SUBMITTED','APPROVED','REJECTED','WITHDRAWN','ARCHIVED'))
);
CREATE TABLE "wallet_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"from_user_id" text,
	"to_user_id" text NOT NULL,
	"course_id" text,
	"amount_vnd" integer NOT NULL,
	"actor_id" text,
	"reason" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL



	CONSTRAINT "wallet_positive_amount" CHECK("wallet_transactions"."amount_vnd" BETWEEN 1 AND 100000000),
	CONSTRAINT "wallet_transaction_shape" CHECK(
    ("wallet_transactions"."kind" = 'WELCOME' AND "wallet_transactions"."from_user_id" IS NULL AND "wallet_transactions"."course_id" IS NULL AND "wallet_transactions"."actor_id" IS NULL)
    OR ("wallet_transactions"."kind" = 'GRANT' AND "wallet_transactions"."from_user_id" IS NULL AND "wallet_transactions"."course_id" IS NULL AND "wallet_transactions"."actor_id" IS NOT NULL)
    OR ("wallet_transactions"."kind" = 'PURCHASE' AND "wallet_transactions"."from_user_id" IS NOT NULL AND "wallet_transactions"."from_user_id" <> "wallet_transactions"."to_user_id"
      AND "wallet_transactions"."course_id" IS NOT NULL AND "wallet_transactions"."actor_id" IS NULL)
  )
);
CREATE TABLE "tutor_ai_calls" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"thread_id" text NOT NULL,
	"thread_version" integer NOT NULL,
	"created_at" text NOT NULL
);
ALTER TABLE "active_attempts" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "active_attempts" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "active_attempts" ADD FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "attempts" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "attempts" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "completions" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "completions" ADD FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "courses" ADD FOREIGN KEY ("owner_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "enrollments" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "enrollments" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE enrollments ADD FOREIGN KEY(last_lesson_id) REFERENCES lessons(id) DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "lessons" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "materials" ADD FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "notes" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "notes" ADD FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "question_bank" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "quiz_revisions" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_comments" ADD FOREIGN KEY ("post_id") REFERENCES "discussion_posts"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_comments" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_posts" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_posts" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_reports" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_reports" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "discussion_reports" ADD FOREIGN KEY ("reviewer_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_goals" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_goals" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_notifications" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_notifications" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_notifications" ADD FOREIGN KEY ("session_id") REFERENCES "study_sessions"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_notifications" ADD FOREIGN KEY ("post_id") REFERENCES "discussion_posts"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_notifications" ADD FOREIGN KEY ("comment_id") REFERENCES "discussion_comments"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "learning_preferences" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "study_sessions" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "study_sessions" ADD FOREIGN KEY ("goal_id") REFERENCES "learning_goals"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "study_sessions" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "study_sessions" ADD FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "course_quizzes" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_bookings" ADD FOREIGN KEY ("slot_id") REFERENCES "mentor_slots"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_bookings" ADD FOREIGN KEY ("mentor_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_bookings" ADD FOREIGN KEY ("student_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_feedback" ADD FOREIGN KEY ("booking_id") REFERENCES "mentor_bookings"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_feedback" ADD FOREIGN KEY ("student_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_feedback" ADD FOREIGN KEY ("mentor_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_profiles" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "mentor_slots" ADD FOREIGN KEY ("mentor_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "named_quiz_attempts" ADD FOREIGN KEY ("quiz_id") REFERENCES "course_quizzes"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "named_quiz_attempts" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "named_quiz_attempts" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "named_quiz_revisions" ADD FOREIGN KEY ("quiz_id") REFERENCES "course_quizzes"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "restore_previews" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "restore_previews" ADD FOREIGN KEY ("backup_id") REFERENCES "backups"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "lab_exercises" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "lab_runs" ADD FOREIGN KEY ("lab_id") REFERENCES "lab_exercises"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "lab_runs" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "lab_runs" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "auth_accounts" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "auth_sessions" ADD FOREIGN KEY ("user_id") REFERENCES "auth_accounts"("user_id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "certificates" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "certificates" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "community_files" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "community_files" ADD FOREIGN KEY ("owner_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "community_files" ADD FOREIGN KEY ("post_id") REFERENCES "discussion_posts"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "community_files" ADD FOREIGN KEY ("message_id") REFERENCES "direct_messages"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "conversation_blocks" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "conversation_blocks" ADD FOREIGN KEY ("blocked_user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "conversations" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "conversations" ADD FOREIGN KEY ("participant_a") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "conversations" ADD FOREIGN KEY ("participant_b") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "direct_messages" ADD FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "direct_messages" ADD FOREIGN KEY ("sender_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "auth_recovery_codes" ADD FOREIGN KEY ("user_id") REFERENCES "auth_accounts"("user_id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "push_deliveries" ADD FOREIGN KEY ("notification_id") REFERENCES "learning_notifications"("id") ON UPDATE no action ON DELETE cascade DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "push_deliveries" ADD FOREIGN KEY ("subscription_id") REFERENCES "push_subscriptions"("id") ON UPDATE no action ON DELETE cascade DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "push_subscriptions" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE cascade DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "auth_email_verifications" ADD FOREIGN KEY ("user_id") REFERENCES "auth_accounts"("user_id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "email_tokens" ADD FOREIGN KEY ("user_id") REFERENCES "auth_accounts"("user_id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "tutor_messages" ADD FOREIGN KEY ("thread_id") REFERENCES "tutor_threads"("id") ON UPDATE no action ON DELETE cascade DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "tutor_threads" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "tutor_threads" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "payment_orders" ADD FOREIGN KEY ("user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "payment_orders" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "course_review_events" ADD FOREIGN KEY ("owner_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "course_review_events" ADD FOREIGN KEY ("actor_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "wallet_transactions" ADD FOREIGN KEY ("from_user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "wallet_transactions" ADD FOREIGN KEY ("to_user_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "wallet_transactions" ADD FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "wallet_transactions" ADD FOREIGN KEY ("actor_id") REFERENCES "members"("id") ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY IMMEDIATE;
CREATE UNIQUE INDEX "lesson_order" ON "lessons" ("course_id","position");
CREATE UNIQUE INDEX "categories_normalized_unique" ON "categories" ("normalized");
CREATE UNIQUE INDEX "one_open_report" ON "discussion_reports" ("user_id","target_type","target_id") WHERE status = 'OPEN';
CREATE UNIQUE INDEX "learning_notifications_dedupe_key_unique" ON "learning_notifications" ("dedupe_key");
CREATE INDEX "comments_post_date" ON "discussion_comments" ("post_id","created_at");
CREATE INDEX "comments_user_rate" ON "discussion_comments" ("user_id","created_at");
CREATE INDEX "posts_course_date" ON "discussion_posts" ("course_id","created_at");
CREATE INDEX "posts_user_rate" ON "discussion_posts" ("user_id","created_at");
CREATE INDEX "reports_status_date" ON "discussion_reports" ("status","created_at");
CREATE INDEX "goals_user_status" ON "learning_goals" ("user_id","status");
CREATE INDEX "notifications_user_date" ON "learning_notifications" ("user_id","invalidated","created_at");
CREATE INDEX "sessions_user_start" ON "study_sessions" ("user_id","starts_at");
CREATE INDEX "sessions_due" ON "study_sessions" ("user_id","status","reminder_at");
CREATE INDEX "course_quiz_course" ON "course_quizzes" ("course_id");
CREATE UNIQUE INDEX "one_reserved_mentor_slot" ON "mentor_bookings" ("slot_id") WHERE status IN ('REQUESTED','CONFIRMED');
CREATE INDEX "booking_student" ON "mentor_bookings" ("student_id","created_at");
CREATE INDEX "booking_mentor" ON "mentor_bookings" ("mentor_id","created_at");
CREATE INDEX "mentor_slots_date" ON "mentor_slots" ("mentor_id","starts_at");
CREATE UNIQUE INDEX "one_active_named_attempt" ON "named_quiz_attempts" ("user_id","quiz_id") WHERE status = 'IN_PROGRESS';
CREATE INDEX "named_attempt_user" ON "named_quiz_attempts" ("user_id","created_at");
CREATE INDEX "lab_course" ON "lab_exercises" ("course_id");
CREATE UNIQUE INDEX "one_active_lab_run" ON "lab_runs" ("user_id","lab_id") WHERE status IN ('SUBMITTING','RUNNING');
CREATE INDEX "lab_runs_user" ON "lab_runs" ("user_id","created_at");
CREATE UNIQUE INDEX "auth_accounts_email_unique" ON "auth_accounts" ("email");
CREATE INDEX "auth_sessions_user" ON "auth_sessions" ("user_id");
CREATE UNIQUE INDEX "one_certificate_per_course" ON "certificates" ("user_id","course_id");
CREATE INDEX "community_file_status" ON "community_files" ("status","created_at");
CREATE UNIQUE INDEX "one_course_conversation" ON "conversations" ("course_id","participant_a","participant_b");
CREATE INDEX "messages_conversation_date" ON "direct_messages" ("conversation_id","created_at");
CREATE INDEX "push_due" ON "push_deliveries" ("status","next_attempt_at");
CREATE UNIQUE INDEX "push_subscriptions_endpoint_unique" ON "push_subscriptions" ("endpoint");
CREATE INDEX "push_user" ON "push_subscriptions" ("user_id");
CREATE INDEX "email_tokens_user" ON "email_tokens" ("user_id","purpose");
CREATE INDEX "email_tokens_expiry" ON "email_tokens" ("expires_at");
CREATE UNIQUE INDEX "tutor_message_request" ON "tutor_messages" ("thread_id","request_id");
CREATE INDEX "tutor_threads_user_course" ON "tutor_threads" ("user_id","course_id","updated_at");
CREATE INDEX "orders_user" ON "payment_orders" ("user_id","created_at");
CREATE UNIQUE INDEX "order_provider_transaction" ON "payment_orders" ("provider_transaction");
CREATE INDEX "reviews_course_time" ON "course_review_events" ("course_id","created_at");
CREATE INDEX "reviews_owner_time" ON "course_review_events" ("owner_id","created_at");
CREATE INDEX "wallet_recipient" ON "wallet_transactions" ("to_user_id","created_at");
CREATE INDEX "wallet_sender" ON "wallet_transactions" ("from_user_id","created_at");
CREATE UNIQUE INDEX "wallet_welcome_once" ON "wallet_transactions" ("to_user_id") WHERE "wallet_transactions"."kind" = 'WELCOME';
CREATE UNIQUE INDEX "wallet_course_purchase_once" ON "wallet_transactions" ("from_user_id","course_id") WHERE "wallet_transactions"."kind" = 'PURCHASE';
CREATE INDEX "tutor_ai_time" ON "tutor_ai_calls" ("created_at");
CREATE INDEX "tutor_ai_user_time" ON "tutor_ai_calls" ("user_id","created_at");
CREATE INDEX "tutor_ai_thread_version" ON "tutor_ai_calls" ("thread_id","thread_version","created_at");

CREATE VIEW study_tables AS SELECT tablename AS name, 'table'::text AS type FROM pg_tables WHERE schemaname='public';
CREATE FUNCTION study_json_array_length(value text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_array_length(value::jsonb) $$;
CREATE FUNCTION study_julianday(value text) RETURNS double precision LANGUAGE sql IMMUTABLE AS $$ SELECT extract(epoch FROM value::timestamptz)::double precision / 86400 + 2440587.5 $$;
CREATE FUNCTION length(value integer) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT length(value::text) $$;
CREATE FUNCTION round(value double precision, digits integer) RETURNS double precision LANGUAGE sql IMMUTABLE AS $$ SELECT round(value::numeric,digits)::double precision $$;
CREATE FUNCTION length(value double precision) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT length(value::text) $$;
