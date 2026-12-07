-- BIRLAB launch workflow + payments migration for MySQL
-- Select database u673128629_App in phpMyAdmin, then Import this file.
-- Adds app-submission tracking and payment ledger to the existing schema.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `LaunchApplication` (
  `id` VARCHAR(191) NOT NULL,
  `businessId` VARCHAR(191) NOT NULL,
  `status` ENUM('DRAFT','MATERIALS_SUBMITTED','IN_PROGRESS','READY_FOR_PAYMENT','PAID','PUBLISHED','CANCELED') NOT NULL DEFAULT 'DRAFT',
  `appName` VARCHAR(191) NULL,
  `appDescription` TEXT NULL,
  `appIconUrl` VARCHAR(2048) NULL,
  `storeListingText` TEXT NULL,
  `privacyPolicyUrl` VARCHAR(2048) NULL,
  `requestedFeatures` JSON NULL,
  `materialsSubmittedAt` DATETIME(3) NULL,
  `executionStartsAt` DATETIME(3) NULL,
  `targetPublishAt` DATETIME(3) NULL,
  `setupFee` INT NOT NULL DEFAULT 299,
  `monthlyFee` INT NOT NULL DEFAULT 79,
  `paymentStatus` VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
  `paymentReference` VARCHAR(191) NULL,
  `paidAt` DATETIME(3) NULL,
  `publishedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `LaunchApplication_businessId_key` (`businessId`),
  UNIQUE KEY `LaunchApplication_paymentReference_key` (`paymentReference`),
  KEY `LaunchApplication_status_createdAt_idx` (`status`,`createdAt`),
  CONSTRAINT `LaunchApplication_businessId_fkey` FOREIGN KEY (`businessId`)
    REFERENCES `Business` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Payment` (
  `id` VARCHAR(191) NOT NULL,
  `businessId` VARCHAR(191) NOT NULL,
  `applicationId` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(32) NOT NULL DEFAULT 'EPOINT',
  `orderId` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `currency` VARCHAR(3) NOT NULL DEFAULT 'AZN',
  `purpose` VARCHAR(32) NOT NULL DEFAULT 'SETUP_FEE',
  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `providerTransaction` VARCHAR(191) NULL,
  `paidAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Payment_orderId_key` (`orderId`),
  KEY `Payment_businessId_status_idx` (`businessId`,`status`),
  CONSTRAINT `Payment_businessId_fkey` FOREIGN KEY (`businessId`)
    REFERENCES `Business` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `Payment_applicationId_fkey` FOREIGN KEY (`applicationId`)
    REFERENCES `LaunchApplication` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
