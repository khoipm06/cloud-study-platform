CREATE TABLE `tutor_ai_calls` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`thread_id` text NOT NULL,
	`thread_version` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `tutor_ai_time` ON `tutor_ai_calls` (`created_at`);--> statement-breakpoint
CREATE INDEX `tutor_ai_user_time` ON `tutor_ai_calls` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `tutor_ai_thread_version` ON `tutor_ai_calls` (`thread_id`,`thread_version`,`created_at`);