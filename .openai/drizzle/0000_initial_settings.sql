CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`thresholds` text NOT NULL,
	`qr_updated` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
