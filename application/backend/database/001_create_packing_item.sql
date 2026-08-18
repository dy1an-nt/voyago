-- Apply manually to an existing VoyaGoDB database.
-- Idempotent by design: safe to run again after the table already exists.
CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`PackingItem` (
  `packing_item_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `category` VARCHAR(50) NOT NULL DEFAULT 'Other',
  `is_packed` TINYINT(1) NOT NULL DEFAULT '0',
  `created_at` DATETIME NOT NULL DEFAULT NOW(),
  `updated_at` DATETIME NOT NULL DEFAULT NOW() ON UPDATE NOW(),
  PRIMARY KEY (`packing_item_id`),
  INDEX `FK_PACKINGITEM_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  CONSTRAINT `FK_PACKINGITEM_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;
