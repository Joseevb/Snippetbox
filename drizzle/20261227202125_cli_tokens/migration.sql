CREATE TABLE `cli_tokens` (
	`id` text PRIMARY KEY,
	`userId` text NOT NULL,
	`name` text NOT NULL,
	`digest` text NOT NULL UNIQUE,
	`scope` text NOT NULL,
	`target` text,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`expiresAt` integer NOT NULL,
	`lastUsedAt` integer,
	CONSTRAINT `fk_cli_tokens_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `cli_tokens_owner_idx` ON `cli_tokens` (`userId`);