SET @column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'VoyaGoDB'
    AND TABLE_NAME = 'Destination'
    AND COLUMN_NAME = 'advisory_level'
);

SET @add_column = IF(
  @column_exists = 0,
  'ALTER TABLE `VoyaGoDB`.`Destination` ADD COLUMN `advisory_level` TINYINT UNSIGNED NULL DEFAULT NULL COMMENT ''U.S. Department of State travel advisory level (1-4)'' AFTER `longitude`',
  'SELECT 1'
);
PREPARE advisory_migration FROM @add_column;
EXECUTE advisory_migration;
DEALLOCATE PREPARE advisory_migration;

SOURCE /migrations/destination_seeds.sql;
