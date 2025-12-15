CREATE TABLE `bidders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`fileUrl` text,
	`fileKey` varchar(512),
	`fileName` varchar(255),
	`totalPrice` bigint DEFAULT 0,
	`civilTotal` bigint DEFAULT 0,
	`installTotal` bigint DEFAULT 0,
	`status` enum('pending','parsing','completed','error') NOT NULL DEFAULT 'pending',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bidders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pricingItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`unitWorkId` int NOT NULL,
	`bidderId` int NOT NULL,
	`projectCode` varchar(64) NOT NULL,
	`projectName` varchar(512) NOT NULL,
	`unit` varchar(32),
	`quantity` varchar(64),
	`unitPrice` bigint DEFAULT 0,
	`totalPrice` bigint DEFAULT 0,
	`laborCost` bigint DEFAULT 0,
	`machineCost` bigint DEFAULT 0,
	`managementCost` bigint DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pricingItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitProjects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bidderId` int NOT NULL,
	`sheetCode` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` enum('civil','install') NOT NULL,
	`sheetType` enum('division','measure') NOT NULL,
	`totalPrice` bigint DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitProjects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitWorks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`unitProjectId` int NOT NULL,
	`bidderId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`originalTotal` bigint DEFAULT 0,
	`calculatedTotal` bigint DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitWorks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `validationErrors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bidderId` int NOT NULL,
	`sheetName` varchar(255),
	`rowNumber` int,
	`errorType` varchar(64) NOT NULL,
	`errorMessage` text NOT NULL,
	`fieldName` varchar(64),
	`fieldValue` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `validationErrors_id` PRIMARY KEY(`id`)
);
