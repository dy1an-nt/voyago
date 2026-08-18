-- Apply manually to an existing VoyaGoDB database after confirming there are
-- no duplicate (city, country_id) pairs. If duplicates exist, ALTER fails
-- without deleting or rewriting any destination rows.
SET @destination_city_country_index_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = 'VoyaGoDB'
    AND TABLE_NAME = 'Destination'
    AND INDEX_NAME = 'UQ_DESTINATION_CITY_COUNTRY'
);

SET @add_destination_city_country_index = IF(
  @destination_city_country_index_exists = 0,
  'ALTER TABLE `VoyaGoDB`.`Destination` ADD UNIQUE INDEX `UQ_DESTINATION_CITY_COUNTRY` (`city` ASC, `country_id` ASC) VISIBLE',
  'SELECT 1'
);
PREPARE destination_city_country_migration FROM @add_destination_city_country_index;
EXECUTE destination_city_country_migration;
DEALLOCATE PREPARE destination_city_country_migration;
