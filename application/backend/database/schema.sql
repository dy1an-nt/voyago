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
-- Table `VoyaGoDB`.`Currency`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Currency` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Currency` (
  `name` VARCHAR(100) NOT NULL,
  `currency_code` CHAR(3) NOT NULL COMMENT 'ISO 4217 (ex. USD, EUR, JPY)',
  `symbol` VARCHAR(3) NULL DEFAULT NULL,
  PRIMARY KEY (`currency_code`),
  UNIQUE INDEX `UQ_CURRENCY_NAME` (`name` ASC) VISIBLE,
  UNIQUE INDEX `UQ_CURRENCY_CODE` (`currency_code` ASC) VISIBLE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Continent`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Continent` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Continent` (
  `name` VARCHAR(50) NOT NULL,
  `continent_code` CHAR(2) NOT NULL COMMENT 'ISO 3166-2 (ex. EU, AF, NA)',
  PRIMARY KEY (`continent_code`),
  UNIQUE INDEX `UQ_CONTINENT_NAME` (`name` ASC) VISIBLE,
  UNIQUE INDEX `UQ_CONTINENT_CODE` (`continent_code` ASC) VISIBLE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Country`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Country` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Country` (
  `country_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(50) NOT NULL,
  `country_code` CHAR(2) NOT NULL COMMENT 'ISO 3166-2 (ex. US, JP, FR)',
  `currency_code` CHAR(3) NOT NULL COMMENT 'default/local currency for this country',
  `continent_code` CHAR(2) NOT NULL COMMENT 'ISO 3166-2 (ex. EU, AF, NA)',
  PRIMARY KEY (`country_id`),
  UNIQUE INDEX `UQ_COUNTRY_NAME` (`name` ASC) VISIBLE,
  UNIQUE INDEX `UQ_COUNTRY_CODE` (`country_code` ASC) VISIBLE,
  INDEX `FK_COUNTRY_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_COUNTRY_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX `FK_COUNTRY_CONTINENTCODE_idx` (`continent_code` ASC) VISIBLE,
  CONSTRAINT `FK_COUNTRY_CONTINENTCODE`
    FOREIGN KEY (`continent_code`)
    REFERENCES `VoyaGoDB`.`Continent` (`continent_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Destination`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Destination` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Destination` (
  `destination_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `country_id` INT UNSIGNED NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `location_name` VARCHAR(100) NULL DEFAULT NULL,
  `latitude` DECIMAL(9,6) NULL DEFAULT NULL,
  `longitude` DECIMAL(9,6) NULL DEFAULT NULL,
  PRIMARY KEY (`destination_id`, `country_id`),
  INDEX `DESTINATION_NAME_idx` (`city` ASC) VISIBLE,
  INDEX `FK_DESTINATION_COUNTRYID_idx` (`country_id` ASC) VISIBLE,
  CONSTRAINT `FK_DESTINATION_COUNTRYID`
    FOREIGN KEY (`country_id`)
    REFERENCES `VoyaGoDB`.`Country` (`country_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`PointOfInterest`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`PointOfInterest` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`PointOfInterest` (
  `poi_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `destination_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `poi_type` ENUM('Food Stop', 'Accommodation', 'Attraction', 'Shop', 'Other') NOT NULL,
  `description` VARCHAR(1000) NULL DEFAULT NULL,
  `address` VARCHAR(255) NULL DEFAULT NULL,
  `latitude` DECIMAL(9,6) NULL DEFAULT NULL,
  `longitude` DECIMAL(9,6) NULL DEFAULT NULL,
  `estimated_cost` DECIMAL(10,2) NULL DEFAULT NULL,
  `currency_code` CHAR(3) NULL DEFAULT NULL,
  PRIMARY KEY (`poi_id`),
  INDEX `FK_POI_DESTINATIONID_idx` (`destination_id` ASC) VISIBLE,
  INDEX `FK_POI_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_POI_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_POI_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Accommodation`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Accommodation` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Accommodation` (
  `poi_id` INT UNSIGNED NOT NULL,
  `accommodation_type` VARCHAR(100) NULL DEFAULT NULL,
  `nightly_rate` DECIMAL(10,2) NULL DEFAULT NULL,
  `rooms_available` SMALLINT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (`poi_id`),
  CONSTRAINT `FK_ACCOMMODATION_POIID`
    FOREIGN KEY (`poi_id`)
    REFERENCES `VoyaGoDB`.`PointOfInterest` (`poi_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`ActivityWarning`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`ActivityWarning` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`ActivityWarning` (
  `activity_warning_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `destination_id` INT UNSIGNED NOT NULL,
  `activity_keyword` VARCHAR(100) NOT NULL,
  `warning_title` VARCHAR(150) NOT NULL,
  `description` VARCHAR(1000) NULL DEFAULT NULL,
  `severity_level` ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Low',
  PRIMARY KEY (`activity_warning_id`, `destination_id`),
  INDEX `FK_ACTIVITYWARNING_DESTINATIONID_idx` (`destination_id` ASC) VISIBLE,
  INDEX `IDX_ACTIVITYWARNING_KEYWORD` (`activity_keyword` ASC) VISIBLE,
  CONSTRAINT `FK_ACTIVITYWARNING_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Attraction`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Attraction` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Attraction` (
  `poi_id` INT UNSIGNED NOT NULL,
  `attraction_type` VARCHAR(100) NULL DEFAULT NULL,
  `admission_fee` DECIMAL(10,2) NULL DEFAULT NULL,
  PRIMARY KEY (`poi_id`),
  CONSTRAINT `FK_ATTRACTION_POIID`
    FOREIGN KEY (`poi_id`)
    REFERENCES `VoyaGoDB`.`PointOfInterest` (`poi_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`ExchangeRate`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`ExchangeRate` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`ExchangeRate` (
  `exchange_rate_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `base_currency_code` CHAR(3) NOT NULL,
  `target_currency_code` CHAR(3) NOT NULL,
  `rate_value` DECIMAL(18,8) NOT NULL,
  `source_name` VARCHAR(100) NULL DEFAULT NULL,
  `retrieved_at` DATETIME NOT NULL,
  PRIMARY KEY (`exchange_rate_id`, `target_currency_code`, `base_currency_code`),
  INDEX `IDX_EXCHANGERATE_PAIR` (`base_currency_code` ASC, `target_currency_code` ASC, `retrieved_at` ASC) VISIBLE,
  INDEX `FK_EXCHANGERATE_TARGETCURRENCYCODE_idx` (`target_currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_EXCHANGERATE_BASECURRENCYCODE`
    FOREIGN KEY (`base_currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_EXCHANGERATE_TARGETCURRENCYCODE`
    FOREIGN KEY (`target_currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`TripStatus`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`TripStatus` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TripStatus` (
  `trip_status_id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `status` ENUM('Planning', 'Upcoming', 'In Progress', 'Completed') NOT NULL,
  PRIMARY KEY (`trip_status_id`),
  UNIQUE INDEX `UQ_TRIPSTATUS_STATUS` (`status` ASC) VISIBLE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Traveler`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Traveler` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Traveler` (
  `traveler_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(45) NULL DEFAULT NULL,
  `email` VARCHAR(100) NULL DEFAULT NULL,
  `password` VARCHAR(255) NULL DEFAULT NULL,
  `display_name` VARCHAR(45) NULL DEFAULT NULL,
  `first_name` VARCHAR(45) NULL DEFAULT NULL,
  `last_name` VARCHAR(45) NULL DEFAULT NULL,
  `home_country_id` INT UNSIGNED NULL DEFAULT NULL,
  `home_currency_code` CHAR(3) NULL DEFAULT NULL COMMENT 'Traveler preferred/home currency',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`traveler_id`),
  UNIQUE INDEX `UQ_TRAVELER_EMAIL` (`email` ASC) VISIBLE,
  UNIQUE INDEX `UQ_TRAVELER_USERNAME` (`username` ASC) VISIBLE,
  INDEX `FK_TRAVELER_HOMECOUNTRYID_idx` (`home_country_id` ASC) VISIBLE,
  INDEX `FK_TRAVELER_HOMECURRENCYCODE_idx` (`home_currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_TRAVELER_HOMECOUNTRYID`
    FOREIGN KEY (`home_country_id`)
    REFERENCES `VoyaGoDB`.`Country` (`country_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_TRAVELER_HOMECURRENCYCODE`
    FOREIGN KEY (`home_currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE SET NULL
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Trip`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Trip` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Trip` (
  `trip_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_owner` INT UNSIGNED NOT NULL COMMENT 'traveler_id of Traveler that created this Trip entry',
  `trip_status_id` TINYINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `description` VARCHAR(255) NULL DEFAULT NULL,
  `start_date` DATE NULL DEFAULT NULL,
  `end_date` DATE NULL DEFAULT NULL,
  `notes` VARCHAR(1000) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`trip_id`, `trip_status_id`, `trip_owner`),
  INDEX `FK_TRIP_TRIPOWNER_idx` (`trip_owner` ASC) VISIBLE,
  INDEX `FK_TRIP_STATUSID_idx` (`trip_status_id` ASC) VISIBLE,
  CONSTRAINT `FK_TRIP_STATUSID`
    FOREIGN KEY (`trip_status_id`)
    REFERENCES `VoyaGoDB`.`TripStatus` (`trip_status_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_TRIP_TRIPOWNER`
    FOREIGN KEY (`trip_owner`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Budget`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Budget` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Budget` (
  `budget_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `budget_ceiling` DECIMAL(10,2) NOT NULL,
  `currency_code` CHAR(3) NOT NULL,
  `exchange_rate_id` INT UNSIGNED NULL DEFAULT NULL,
  `notes` VARCHAR(1000) NULL DEFAULT NULL,
  PRIMARY KEY (`budget_id`, `trip_id`),
  UNIQUE INDEX `UQ_BUDGET_TRIPID` (`trip_id` ASC) VISIBLE,
  INDEX `FK_BUDGET_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  INDEX `FK_BUDGET_EXCHANGERATEID_idx` (`exchange_rate_id` ASC) VISIBLE,
  CONSTRAINT `FK_BUDGET_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_BUDGET_EXCHANGERATEID`
    FOREIGN KEY (`exchange_rate_id`)
    REFERENCES `VoyaGoDB`.`ExchangeRate` (`exchange_rate_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_BUDGET_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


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
  PRIMARY KEY (`summary_id`, `destination_id`),
  UNIQUE INDEX `UQ_DESTINATIONSUMMARY_DESTINATIONID` (`destination_id` ASC) VISIBLE,
  CONSTRAINT `FK_DESTINATIONSUMMARY_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`ItineraryItem`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`ItineraryItem` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`ItineraryItem` (
  `itinerary_item_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `destination_id` INT UNSIGNED NULL DEFAULT NULL,
  `poi_id` INT UNSIGNED NULL DEFAULT NULL,
  `activity_warning_id` INT UNSIGNED NULL DEFAULT NULL,
  `name` VARCHAR(100) NOT NULL,
  `item_type` ENUM('Activity', 'Accommodation', 'Food Stop', 'Transportation', 'Flight', 'Attraction', 'Shop', 'Other') NOT NULL,
  `description` VARCHAR(1000) NULL DEFAULT NULL,
  `start_datetime` DATETIME NULL DEFAULT NULL,
  `end_datetime` DATETIME NULL DEFAULT NULL,
  `day_number` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `location_name` VARCHAR(100) NULL DEFAULT NULL,
  `address` VARCHAR(255) NULL DEFAULT NULL,
  `travel_time_minutes` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `flight_details` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`itinerary_item_id`, `trip_id`),
  INDEX `FK_ITINERARYITEM_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  INDEX `FK_ITINERARYITEM_DESTINATIONID_idx` (`destination_id` ASC) VISIBLE,
  INDEX `FK_ITINERARYITEM_POIID_idx` (`poi_id` ASC) VISIBLE,
  INDEX `FK_ITINERARYITEM_ACTIVITYWARNINGID_idx` (`activity_warning_id` ASC) VISIBLE,
  CONSTRAINT `FK_ITINERARYITEM_ACTIVITYWARNINGID`
    FOREIGN KEY (`activity_warning_id`)
    REFERENCES `VoyaGoDB`.`ActivityWarning` (`activity_warning_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_ITINERARYITEM_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_ITINERARYITEM_POIID`
    FOREIGN KEY (`poi_id`)
    REFERENCES `VoyaGoDB`.`PointOfInterest` (`poi_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_ITINERARYITEM_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Expense`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Expense` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Expense` (
  `expense_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `budget_id` INT UNSIGNED NOT NULL,
  `itinerary_item_id` INT UNSIGNED NOT NULL,
  `paid_by_traveler_id` INT UNSIGNED DEFAULT 0,
  `description` VARCHAR(255) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `currency_code` CHAR(3) NOT NULL,
  `exchange_rate_id` INT UNSIGNED NULL DEFAULT NULL,
  `expense_status` ENUM('Estimated', 'Confirmed', 'Paid', 'Cancelled') NOT NULL DEFAULT 'Estimated',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`expense_id`, `budget_id`, `itinerary_item_id`),
  INDEX `FK_EXPENSE_BUDGETID_idx` (`budget_id` ASC) VISIBLE,
  INDEX `FK_EXPENSE_ITINERARYITEMID_idx` (`itinerary_item_id` ASC) VISIBLE,
  INDEX `FK_EXPENSE_TRAVELERID_idx` (`paid_by_traveler_id` ASC) VISIBLE,
  INDEX `FK_EXPENSE_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  INDEX `FK_EXPENSE_EXCHANGERATEID_idx` (`exchange_rate_id` ASC) VISIBLE,
  CONSTRAINT `FK_EXPENSE_BUDGETID`
    FOREIGN KEY (`budget_id`)
    REFERENCES `VoyaGoDB`.`Budget` (`budget_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_EXPENSE_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_EXPENSE_EXCHANGERATEID`
    FOREIGN KEY (`exchange_rate_id`)
    REFERENCES `VoyaGoDB`.`ExchangeRate` (`exchange_rate_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_EXPENSE_ITINERARYITEMID`
    FOREIGN KEY (`itinerary_item_id`)
    REFERENCES `VoyaGoDB`.`ItineraryItem` (`itinerary_item_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_EXPENSE_TRAVELERID`
    FOREIGN KEY (`paid_by_traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`FlightRecommendation`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`FlightRecommendation` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`FlightRecommendation` (
  `flight_recommendation_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `destination_id` INT UNSIGNED NOT NULL,
  `itinerary_item_id` INT UNSIGNED NULL DEFAULT NULL,
  `departure_airport` VARCHAR(100) NOT NULL,
  `arrival_airport` VARCHAR(100) NOT NULL,
  `airline` VARCHAR(100) NOT NULL,
  `flight_number` VARCHAR(20) NULL DEFAULT NULL,
  `departure_datetime` DATETIME NOT NULL,
  `arrival_datetime` DATETIME NOT NULL,
  `estimated_price` DECIMAL(10,2) NULL DEFAULT NULL,
  `currency_code` CHAR(3) NULL DEFAULT NULL,
  PRIMARY KEY (`flight_recommendation_id`, `destination_id`),
  INDEX `FK_FLIGHT_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  INDEX `FK_FLIGHT_DESTINATIONID_idx` (`destination_id` ASC) VISIBLE,
  INDEX `FK_FLIGHT_ITINERARYITEMID_idx` (`itinerary_item_id` ASC) VISIBLE,
  INDEX `FK_FLIGHT_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_FLIGHT_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_FLIGHT_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_FLIGHT_ITINERARYITEMID`
    FOREIGN KEY (`itinerary_item_id`)
    REFERENCES `VoyaGoDB`.`ItineraryItem` (`itinerary_item_id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `FK_FLIGHT_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`FoodStop`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`FoodStop` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`FoodStop` (
  `poi_id` INT UNSIGNED NOT NULL,
  `cuisine_type` VARCHAR(100) NULL DEFAULT NULL,
  `price_level` ENUM('Low', 'Medium', 'High') NULL DEFAULT NULL,
  PRIMARY KEY (`poi_id`),
  CONSTRAINT `FK_FOODSTOP_POIID`
    FOREIGN KEY (`poi_id`)
    REFERENCES `VoyaGoDB`.`PointOfInterest` (`poi_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`GroupTrip`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`GroupTrip` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`GroupTrip` (
  `group_trip_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `group_name` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`group_trip_id`),
  UNIQUE INDEX `UQ_GROUPTRIP_TRIPID` (`trip_id` ASC) VISIBLE,
  CONSTRAINT `FK_GROUPTRIP_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`GroupTraveler`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`GroupTraveler` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`GroupTraveler` (
  `group_traveler_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `group_trip_id` INT UNSIGNED NOT NULL,
  `traveler_id` INT UNSIGNED NOT NULL,
  `role` ENUM('Coordinator', 'Member') NOT NULL DEFAULT 'Member',
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`group_traveler_id`),
  UNIQUE INDEX `UQ_GROUPTRAVELER_GROUP_TRAVELER` (`group_trip_id` ASC, `traveler_id` ASC) VISIBLE,
  INDEX `FK_GROUPTRAVELER_TRAVELERID_idx` (`traveler_id` ASC) VISIBLE,
  CONSTRAINT `FK_GROUPTRAVELER_GROUPID`
    FOREIGN KEY (`group_trip_id`)
    REFERENCES `VoyaGoDB`.`GroupTrip` (`group_trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_GROUPTRAVELER_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`HealthRequirement`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`HealthRequirement` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`HealthRequirement` (
  `health_requirement_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `country_id` INT UNSIGNED NOT NULL,
  `requirement_name` VARCHAR(150) NOT NULL,
  `description` VARCHAR(1000) NULL DEFAULT NULL,
  `is_required` TINYINT(1) NOT NULL DEFAULT '0',
  `source_url` VARCHAR(500) NULL DEFAULT NULL,
  `retrieved_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`health_requirement_id`, `country_id`),
  INDEX `FK_HEALTHREQUIREMENT_COUNTRYID_idx` (`country_id` ASC) VISIBLE,
  CONSTRAINT `FK_HEALTHREQUIREMENT_COUNTRYID`
    FOREIGN KEY (`country_id`)
    REFERENCES `VoyaGoDB`.`Country` (`country_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Notification`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Notification` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Notification` (
  `notification_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `trip_id` INT UNSIGNED NULL DEFAULT NULL,
  `notification_type` ENUM('Advisory Change', 'Health Reminder', 'Trip Status', 'Activity Warning', 'General') NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `message` VARCHAR(1000) NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT '0',
  `issued_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`notification_id`, `traveler_id`),
  INDEX `FK_NOTIFICATION_TRAVELERID_idx` (`traveler_id` ASC) VISIBLE,
  INDEX `FK_NOTIFICATION_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  CONSTRAINT `FK_NOTIFICATION_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_NOTIFICATION_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Profile`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Profile` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Profile` (
  `profile_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `profile_picture` VARCHAR(255) NULL DEFAULT NULL COMMENT 'URL or path only; binary media is not stored in MySQL',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`profile_id`, `traveler_id`),
  UNIQUE INDEX `UQ_PROFILE_TRAVELERID` (`traveler_id` ASC) VISIBLE,
  CONSTRAINT `FK_PROFILE_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`SafetyAdvisory`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`SafetyAdvisory` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`SafetyAdvisory` (
  `safety_advisory_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `country_id` INT UNSIGNED NOT NULL,
  `advisory_level` TINYINT UNSIGNED NOT NULL,
  `advisory_title` VARCHAR(150) NOT NULL,
  `description` VARCHAR(1000) NULL DEFAULT NULL,
  `source_url` VARCHAR(500) NULL DEFAULT NULL,
  `retrieved_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`safety_advisory_id`, `country_id`),
  INDEX `FK_SAFETYADVISORY_COUNTRYID_idx` (`country_id` ASC) VISIBLE,
  CONSTRAINT `FK_SAFETYADVISORY_COUNTRYID`
    FOREIGN KEY (`country_id`)
    REFERENCES `VoyaGoDB`.`Country` (`country_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`SharedExpense`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`SharedExpense` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`SharedExpense` (
  `shared_expense_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `expense_id` INT UNSIGNED NOT NULL,
  `group_traveler_id` INT UNSIGNED NOT NULL,
  `share_amount` DECIMAL(10,2) NOT NULL,
  `currency_code` CHAR(3) NOT NULL,
  `is_paid` TINYINT(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`shared_expense_id`),
  UNIQUE INDEX `UQ_SHAREDEXPENSE_EXPENSE_GROUPTRAVELER` (`expense_id` ASC, `group_traveler_id` ASC) VISIBLE,
  INDEX `FK_SHAREDEXPENSE_GROUPTRAVELERID_idx` (`group_traveler_id` ASC) VISIBLE,
  INDEX `FK_SHAREDEXPENSE_CURRENCYCODE_idx` (`currency_code` ASC) VISIBLE,
  CONSTRAINT `FK_SHAREDEXPENSE_CURRENCYCODE`
    FOREIGN KEY (`currency_code`)
    REFERENCES `VoyaGoDB`.`Currency` (`currency_code`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_SHAREDEXPENSE_EXPENSEID`
    FOREIGN KEY (`expense_id`)
    REFERENCES `VoyaGoDB`.`Expense` (`expense_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_SHAREDEXPENSE_GROUPTRAVELERID`
    FOREIGN KEY (`group_traveler_id`)
    REFERENCES `VoyaGoDB`.`GroupTraveler` (`group_traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`Shop`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`Shop` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`Shop` (
  `poi_id` INT UNSIGNED NOT NULL,
  `shop_type` VARCHAR(100) NULL DEFAULT NULL,
  PRIMARY KEY (`poi_id`),
  CONSTRAINT `FK_SHOP_POIID`
    FOREIGN KEY (`poi_id`)
    REFERENCES `VoyaGoDB`.`PointOfInterest` (`poi_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`TravelerHealthRequirement`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`TravelerHealthRequirement` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TravelerHealthRequirement` (
  `traveler_health_requirement_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `traveler_id` INT UNSIGNED NOT NULL,
  `trip_id` INT UNSIGNED NOT NULL,
  `health_requirement_id` INT UNSIGNED NOT NULL,
  `is_completed` TINYINT(1) NOT NULL DEFAULT '0',
  `completed_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`traveler_health_requirement_id`),
  UNIQUE INDEX `UQ_TRAVELER_HEALTH_REQ` (`traveler_id` ASC, `trip_id` ASC, `health_requirement_id` ASC) VISIBLE,
  INDEX `FK_THR_TRIPID_idx` (`trip_id` ASC) VISIBLE,
  INDEX `FK_THR_HEALTHREQUIREMENTID_idx` (`health_requirement_id` ASC) VISIBLE,
  CONSTRAINT `FK_THR_HEALTHREQUIREMENTID`
    FOREIGN KEY (`health_requirement_id`)
    REFERENCES `VoyaGoDB`.`HealthRequirement` (`health_requirement_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_THR_TRAVELERID`
    FOREIGN KEY (`traveler_id`)
    REFERENCES `VoyaGoDB`.`Traveler` (`traveler_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `FK_THR_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`TripDestination`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`TripDestination` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TripDestination` (
  `trip_destination_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `destination_id` INT UNSIGNED NOT NULL,
  `is_primary` TINYINT(1) NOT NULL DEFAULT '0' COMMENT 'bool flag for primary destination if a trip contains many destinations',
  PRIMARY KEY (`trip_destination_id`),
  UNIQUE INDEX `UQ_TRIPDESTINATION_TRIP_DESTINATION` (`trip_id` ASC, `destination_id` ASC) VISIBLE,
  INDEX `FK_TRIPDESTINATION_DESTINATIONID_idx` (`destination_id` ASC) VISIBLE,
  CONSTRAINT `FK_TRIPDESTINATION_DESTINATIONID`
    FOREIGN KEY (`destination_id`)
    REFERENCES `VoyaGoDB`.`Destination` (`destination_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `FK_TRIPDESTINATION_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `VoyaGoDB`.`TripInterest`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `VoyaGoDB`.`TripInterest` ;

CREATE TABLE IF NOT EXISTS `VoyaGoDB`.`TripInterest` (
  `trip_interest_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trip_id` INT UNSIGNED NOT NULL,
  `keyword` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`trip_interest_id`),
  UNIQUE INDEX `UQ_TRIPINTEREST_TRIP_KEYWORD` (`trip_id` ASC, `keyword` ASC) VISIBLE,
  CONSTRAINT `FK_TRIPINTEREST_TRIPID`
    FOREIGN KEY (`trip_id`)
    REFERENCES `VoyaGoDB`.`Trip` (`trip_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;
