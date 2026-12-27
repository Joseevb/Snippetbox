CREATE TABLE `cli_codes` (
	`digest` text PRIMARY KEY,
	`userId` text NOT NULL,
	`redirectUri` text NOT NULL,
	`challenge` text NOT NULL,
	`expiresAt` integer NOT NULL,
	CONSTRAINT `fk_cli_codes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `cli_code_expiry_idx` ON `cli_codes` (`expiresAt`);