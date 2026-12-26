CREATE TABLE `collections` (
	`id` text PRIMARY KEY,
	`title` text NOT NULL,
	`userId` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT `fk_collections_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `collections_id_userId_unique` UNIQUE(`id`,`userId`),
	CONSTRAINT `collections_userId_title_unique` UNIQUE(`userId`,`title`)
);
--> statement-breakpoint
CREATE TABLE `snippet_secrets` (
	`snippetId` text PRIMARY KEY,
	`userId` text NOT NULL,
	`payload` text NOT NULL,
	CONSTRAINT `fk_snippet_secrets_userId_user_vaults_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user_vaults`(`userId`) ON DELETE CASCADE,
	CONSTRAINT `fk_snippet_secrets_snippetId_userId_snippets_id_userId_fk` FOREIGN KEY (`snippetId`,`userId`) REFERENCES `snippets`(`id`,`userId`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `snippet_views` (
	`snippetId` text NOT NULL,
	`userId` text NOT NULL,
	`viewed_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT `snippet_views_pk` PRIMARY KEY(`userId`, `snippetId`),
	CONSTRAINT `fk_snippet_views_snippetId_userId_snippets_id_userId_fk` FOREIGN KEY (`snippetId`,`userId`) REFERENCES `snippets`(`id`,`userId`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `snippets` (
	`id` text PRIMARY KEY,
	`title` text NOT NULL,
	`description` text,
	`code` text NOT NULL,
	`files` text DEFAULT '[]' NOT NULL,
	`language` text DEFAULT 'plaintext' NOT NULL,
	`secret` integer DEFAULT false NOT NULL,
	`favorite` integer DEFAULT false NOT NULL,
	`userId` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT `fk_snippets_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `snippets_id_userId_unique` UNIQUE(`id`,`userId`),
	CONSTRAINT "secret_metadata_only" CHECK("secret" = 0 OR ("secret" = 1 AND "title" = 'Encrypted snippet' AND "code" = '' AND "files" = '[]' AND "description" IS NULL AND "language" = 'encrypted'))
);
--> statement-breakpoint
CREATE TABLE `snippets_to_collections` (
	`snippetId` text NOT NULL,
	`collectionId` text NOT NULL,
	`userId` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT `snippets_to_collections_pk` PRIMARY KEY(`snippetId`, `collectionId`),
	CONSTRAINT `fk_snippets_to_collections_snippetId_userId_snippets_id_userId_fk` FOREIGN KEY (`snippetId`,`userId`) REFERENCES `snippets`(`id`,`userId`) ON DELETE CASCADE,
	CONSTRAINT `fk_snippets_to_collections_collectionId_userId_collections_id_userId_fk` FOREIGN KEY (`collectionId`,`userId`) REFERENCES `collections`(`id`,`userId`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `user_vaults` (
	`userId` text PRIMARY KEY,
	`envelope` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT `fk_user_vaults_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` text PRIMARY KEY,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_accounts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL UNIQUE,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`email` text NOT NULL UNIQUE,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `collections_user_updated_idx` ON `collections` (`userId`,`updated_at`);--> statement-breakpoint
CREATE INDEX `snippet_secrets_user_idx` ON `snippet_secrets` (`userId`);--> statement-breakpoint
CREATE INDEX `views_user_viewed_idx` ON `snippet_views` (`userId`,`viewed_at`);--> statement-breakpoint
CREATE INDEX `snippets_user_updated_idx` ON `snippets` (`userId`,`updated_at`);--> statement-breakpoint
CREATE INDEX `memberships_collection_idx` ON `snippets_to_collections` (`collectionId`,`userId`);--> statement-breakpoint
CREATE INDEX `accounts_userId_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_userId_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);