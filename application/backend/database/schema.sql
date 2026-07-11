-- VoyaGo database schema 
-- MySQL Workbench Forward Engineering

SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;
SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- -----------------------------------------------------
-- Schema VoyaGoDB
-- -----------------------------------------------------
CREATE SCHEMA IF NOT EXISTS `VoyaGoDB` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci ;
USE `VoyaGoDB` ;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Traveler`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Travelers` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Travelers` (
  `traveler_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(45) NULL DEFAULT NULL,
  `email` VARCHAR(100) NULL DEFAULT NULL,
  `password` VARCHAR(255) NULL DEFAULT NULL,
  `profile_image_url` VARCHAR(255) NULL DEFAULT NULL,
  `display_name` VARCHAR(35) NULL DEFAULT NULL,
  `first_name` VARCHAR(45) NULL DEFAULT NULL,
  `last_name` VARCHAR(45) NULL DEFAULT NULL,
  `profile_id` INT UNSIGNED COMMENT 'optional FK if Traveler chooses to sign up & create account',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`traveler_id`),
  UNIQUE INDEX `UQ_TRAVELER_EMAIL` (`email` ASC) VISIBLE,
  UNIQUE INDEX `UQ_TRAVELER_USERNAME` (`username` ASC) VISIBLE,
    CONSTRAINT `FK_TRAVELER_PROFILED`
    FOREIGN KEY (`profile_id`)
    REFERENCES `VoyaGoDB`.`Profile` (`profile_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Profile`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Profile` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Profile` (
  `profile_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `profile_picture` VARCHAR(255) NULL DEFAULT NULL COMMENT 'URL or path only; binary media is not stored in MySQL',
  `bio` VARCHAR(264) NULL DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`profile_id`),
  UNIQUE INDEX `UQ_PROFILE_TRAVELERID` (`traveler_id` ASC) VISIBLE,
  CONSTRAINT `FK_PROFILE_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Country`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Country`;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Country` (
  `country_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `country_name` VARCHAR(100) NOT NULL,
  `country_code` CHAR(2) NOT NULL COMMENT 'ISO 3166-1 Alpha-2 (ex, US - united states; RU - russia)',
  `currency_code` CHAR(3) NOT NULL COMMENT 'ISO 4217 (USD, EUR, JPY, etc.)',
  PRIMARY KEY (`country_id`),
  UNIQUE INDEX `UQ_COUNTRY_NAME` (`country_name` ASC) VISIBLE,
  UNIQUE INDEX `UQ_COUNTRY_CODE` (`country_code` ASC) VISIBLE
)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Destination`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Destination`;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Destination` (
  `destination_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED COMMENT 'optional FK to attach to Trip, but can exist alone for searches',
  `country_id` INT UNSIGNED NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `location_name` VARCHAR(100) NULL DEFAULT NULL,
  `latitude` DECIMAL(9,6) NULL DEFAULT NULL,
  `longitude` DECIMAL(9,6) NULL DEFAULT NULL,
  PRIMARY KEY (`destination_id`),
  INDEX `IDX_DESTINATION_NAME` (`city` ASC) VISIBLE,
  INDEX `FK_DESTINATION_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  INDEX `FK_DESTINATION_COUNTRYID_idx` (`country_id` ASC) VISIBLE,
  CONSTRAINT `FK_DESTINATION_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_DESTINATION_COUNTRYID`
    FOREIGN KEY (`country_id`)
    REFERENCES `VoyaGoDB`.`Country` (`country_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`DestinationSummary`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`DestinationSummary` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`DestinationSummary` (
  `summary_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `destination_id` INT UNSIGNED NOT NULL,
  `summary` VARCHAR(1000) NULL DEFAULT NULL,
  `readiness_notes` VARCHAR(1000) NULL DEFAULT NULL,
  `picture_url` VARCHAR(100) NULL DEFAULT NULL,
  PRIMARY KEY (`summary_id`),
  UNIQUE INDEX `UQ_DESTINATIONSUMMARY_DESTINATIONID` (`destination_id` ASC) VISIBLE,
  CONSTRAINT `FK_DESTINATIONSUMMARY_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Trip`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Trip` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Trip` (
  `trip_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `trip_status_id` TINYINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `description` VARCHAR(255) NULL DEFAULT NULL,
  `start_date` DATE NULL DEFAULT NULL,
  `end_date` DATE NULL DEFAULT NULL,
  `interest_keywords` VARCHAR(255) NULL DEFAULT NULL COMMENT 'Stores traveler-entered planning keywords/interests without creating a separate entity',
  `traveler_count` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`trip_id`),
  INDEX `FK_TRIP_TRAVELERID_idx` (`traveler_id` ASC) VISIBLE,
  INDEX `FK_TRIP_STATUSID_idx` (`trip_status_id` ASC) VISIBLE,
  CONSTRAINT `FK_TRIP_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_TRIP_STATUSID`
    FOREIGN KEY (`trip_status_id`)
    REFERENCES `VoyaGoDB`.`TripStatus` (`trip_status_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

-- -----------------------------------------------------
-- Table `VoyaGoDB`.`TripStatus`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`TripStatus` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TripStatus` (
  `trip_status_id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `status` ENUM('Planning', 'Upcoming', 'In Progress', 'Completed') NOT NULL,
  PRIMARY KEY (`trip_status_id`),
  UNIQUE INDEX `UQ_TRIPSTATUS_STATUS` (`status` ASC) VISIBLE)
ENGINE = InnoDB,
DEFAULT CHARACTER SET = utf8mb4;

SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;
