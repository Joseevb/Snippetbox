CREATE TABLE `cli_refresh_tokens` (
	`digest` text PRIMARY KEY,
	`tokenId` text NOT NULL,
	`consumedAt` integer,
	CONSTRAINT `fk_cli_refresh_tokens_tokenId_cli_sessions_tokenId_fk` FOREIGN KEY (`tokenId`) REFERENCES `cli_sessions`(`tokenId`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `cli_sessions` (
	`tokenId` text PRIMARY KEY,
	`expiresAt` integer NOT NULL,
	`idleUntil` integer NOT NULL,
	CONSTRAINT `fk_cli_sessions_tokenId_cli_tokens_id_fk` FOREIGN KEY (`tokenId`) REFERENCES `cli_tokens`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `cli_refresh_session_idx` ON `cli_refresh_tokens` (`tokenId`);