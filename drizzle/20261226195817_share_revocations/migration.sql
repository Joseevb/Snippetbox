CREATE TABLE `share_revocations` (
	`resource` text PRIMARY KEY,
	`userId` text NOT NULL,
	`generation` text NOT NULL,
	CONSTRAINT `fk_share_revocations_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
