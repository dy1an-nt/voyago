-- Apply manually after 003_add_group_itinerary_approval.sql. Idempotent by design.
CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TravelerActivityWarningState` (
  `traveler_activity_warning_state_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `trip_id` INT UNSIGNED NOT NULL,
  `warning_key` CHAR(64) NOT NULL,
  `status` ENUM('Ignored', 'Resolved') NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT NOW() ON UPDATE NOW(),
  PRIMARY KEY (`traveler_activity_warning_state_id`),
  UNIQUE INDEX `UQ_TRAVELER_TRIP_WARNING` (`traveler_id`, `trip_id`, `warning_key`),
  INDEX `FK_TAWS_TRIPID_idx` (`trip_id`),
  CONSTRAINT `FK_TAWS_TRAVELERID`
    FOREIGN KEY (`traveler_id`) REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `FK_TAWS_TRIPID`
    FOREIGN KEY (`trip_id`) REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;
