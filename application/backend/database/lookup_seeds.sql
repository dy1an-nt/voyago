-- seed data for all reference/lookup tables
-- Continent, Currency, Country, TripStatus

--  !! must run after schema and before all other inserts !!

-- -----------------------------------------------------
-- ADDING USER `professor` AS PART OF DOCKER INIT
-- -----------------------------------------------------
CREATE USER IF NOT EXISTS 'professor'@'%' IDENTIFIED BY '';

GRANT SELECT ON *.* TO 'professor'@'%';
GRANT SELECT, CREATE, ALTER ON VoyaGoDB.* TO 'professor'@'%';

FLUSH PRIVILEGES;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Currency`
-- Required before Country because Country.currency_code is an FK.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Currency`
    (`currency_code`, `name`, `symbol`)
VALUES
    ('USD','United States Dollar','$'),
    ('JPY','Japanese Yen','¥'),
    ('EUR','Euro','€'),
    ('GBP','British Pound','£'),
    ('CAD','Canadian Dollar','CA$'),
    ('MXN','Mexican Peso','MX$'),
    ('BRL','Brazilian Real','R$'),
    ('AUD','Australian Dollar','A$'),
    ('THB','Thai Baht','฿'),
    ('KRW','South Korean Won','₩'),
    ('AED','United Arab Emirates Dirham','د.إ')
AS new
ON DUPLICATE KEY UPDATE
    `name` = new.`name`,
    `symbol` = new.`symbol`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Continent`
-- omitting Antarctica bc DB can't handle all that
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Continent`
  (`name`, `continent_code`)
VALUES
  ('Africa', 'AF'),
  ('Asia', 'AS'),
  ('Europe', 'EU'),
  ('North America', 'NA'),
  ('Oceania', 'OC'),
  ('South America', 'SA')
AS new
ON DUPLICATE KEY UPDATE
  name = new.name;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Country`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Country`
    (`country_id`, `name`, `country_code`, `currency_code`, `continent_code`)
VALUES
    (1,'United States','US','USD','NA'),
    (2,'Japan','JP','JPY','AS'),
    (3,'France','FR','EUR','EU'),
    (4,'Italy','IT','EUR','EU'),
    (5,'United Kingdom','GB','GBP','EU'),
    (6,'Spain','ES','EUR','EU'),
    (7,'Canada','CA','CAD','NA'),
    (8,'Mexico','MX','MXN','NA'),
    (9,'Brazil','BR','BRL','SA'),
    (10,'Australia','AU','AUD','OC'),
    (11,'Thailand','TH','THB','AS'),
    (12,'South Korea','KR','KRW','AS'),
    (13,'Germany','DE','EUR','EU'),
    (14,'Greece','GR','EUR','EU'),
    (15,'United Arab Emirates','AE','AED','AS')
AS new
ON DUPLICATE KEY UPDATE
    `name` = new.`name`,
    `country_code` = new.`country_code`,
    `currency_code` = new.`currency_code`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`TripStatus`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`TripStatus`
    (`trip_status_id`, `status`)
VALUES
    (1,'Planning'),
    (2,'Upcoming'),
    (3,'In Progress'),
    (4,'Completed')
AS new
ON DUPLICATE KEY UPDATE
    `status` = new.`status`;
