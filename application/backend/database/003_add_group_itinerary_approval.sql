-- Apply manually after 001_create_packing_item.sql and
-- 002_add_destination_city_country_unique.sql. Idempotent by design.
SET @group_approval_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'VoyaGoDB'
    AND TABLE_NAME = 'GroupTraveler'
    AND COLUMN_NAME = 'itinerary_approved_at'
);

SET @add_group_approval_column = IF(
  @group_approval_column_exists = 0,
  'ALTER TABLE `VoyaGoDB`.`GroupTraveler` ADD COLUMN `itinerary_approved_at` DATETIME NULL DEFAULT NULL AFTER `joined_at`',
  'SELECT 1'
);
PREPARE group_approval_migration FROM @add_group_approval_column;
EXECUTE group_approval_migration;
DEALLOCATE PREPARE group_approval_migration;
