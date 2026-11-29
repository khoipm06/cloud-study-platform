CREATE TABLE `wallet_topups` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`amount_vnd` integer NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`created_at` text NOT NULL,
	`decided_at` text,
	`decided_by` text,
	`reason` text,
	FOREIGN KEY (`user_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "wallet_topup_amount" CHECK("wallet_topups"."amount_vnd" BETWEEN 1 AND 1000000),
	CONSTRAINT "wallet_topup_decision" CHECK(
      ("wallet_topups"."status" = 'PENDING' AND "wallet_topups"."decided_at" IS NULL AND "wallet_topups"."decided_by" IS NULL AND "wallet_topups"."reason" IS NULL)
      OR ("wallet_topups"."status" IN ('APPROVED','REJECTED') AND "wallet_topups"."decided_at" IS NOT NULL AND "wallet_topups"."decided_by" <> "wallet_topups"."user_id" AND "wallet_topups"."decided_by" IS NOT NULL AND "wallet_topups"."reason" IS NOT NULL)
    )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wallet_topup_request` ON `wallet_topups` (`user_id`,`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `wallet_topup_pending_user` ON `wallet_topups` (`user_id`) WHERE "wallet_topups"."status" = 'PENDING';--> statement-breakpoint
CREATE INDEX `wallet_topup_status_time` ON `wallet_topups` (`status`,`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_email_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`email` text NOT NULL,
	`purpose` text NOT NULL,
	`credential_version` integer NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`used_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `auth_accounts`(`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "email_token_purpose" CHECK("__new_email_tokens"."purpose" IN ('VERIFY','RESET','LOGIN'))
);
--> statement-breakpoint
INSERT INTO `__new_email_tokens`("token_hash", "user_id", "email", "purpose", "credential_version", "expires_at", "created_at", "used_at") SELECT "token_hash", "user_id", "email", "purpose", "credential_version", "expires_at", "created_at", "used_at" FROM `email_tokens`;--> statement-breakpoint
DROP TABLE `email_tokens`;--> statement-breakpoint
ALTER TABLE `__new_email_tokens` RENAME TO `email_tokens`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `email_tokens_user` ON `email_tokens` (`user_id`,`purpose`);--> statement-breakpoint
CREATE INDEX `email_tokens_expiry` ON `email_tokens` (`expires_at`);