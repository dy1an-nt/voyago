-- VoyaGo seed data
-- Country and Destination ONLY (for M2 vertical prototype)

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Country`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Country`
    (`country_id`, `country_name`, `country_code`, `currency_code`)
VALUES
    (1,'United States','US','USD'),
    (2,'Japan','JP','JPY'),
    (3,'France','FR','EUR'),
    (4,'Italy','IT','EUR'),
    (5,'United Kingdom','GB','GBP'),
    (6,'Spain','ES','EUR'),
    (7,'Canada','CA','CAD'),
    (8,'Mexico','MX','MXN'),
    (9,'Brazil','BR','BRL'),
    (10,'Australia','AU','AUD'),
    (11,'Thailand','TH','THB'),
    (12,'South Korea','KR','KRW'),
    (13,'Germany','DE','EUR'),
    (14,'Greece','GR','EUR'),
    (15,'United Arab Emirates','AE','AED')
AS new
ON DUPLICATE KEY UPDATE
    country_name = new.country_name,
    country_code = new.country_code,
    currency_code = new.currency_code;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Destination`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Destination`
    (`destination_id`, `trip_id`, `country_id`, `name`, `location_name`, `address`, `latitude`, `longitude`)
VALUES
    (1,NULL,1,'New York City','Manhattan','Manhattan, New York, NY, USA',40.783100,-73.971200),
    (2,NULL,1,'San Francisco','Golden Gate Bridge','Golden Gate Bridge, San Francisco, CA, USA',37.819900,-122.478300),
    (3,NULL,2,'Tokyo','Shibuya Crossing','Shibuya City, Tokyo, Japan',35.659500,139.700500),
    (4,NULL,2,'Kyoto','Fushimi Inari Taisha','68 Fukakusa Yabunouchicho, Kyoto, Japan',34.967100,135.772700),
    (5,NULL,3,'Paris','Eiffel Tower','Champ de Mars, Paris, France',48.858400,2.294500),
    (6,NULL,3,'Nice','Promenade des Anglais','Promenade des Anglais, Nice, France',43.695000,7.265000),
    (7,NULL,4,'Rome','Colosseum','Piazza del Colosseo, Rome, Italy',41.890200,12.492200),
    (8,NULL,4,'Venice','Rialto Bridge','San Polo, Venice, Italy',45.438000,12.335800),
    (9,NULL,5,'London','Big Ben','Westminster, London, United Kingdom',51.500700,-0.124600),
    (10,NULL,5,'Edinburgh','Edinburgh Castle','Castlehill, Edinburgh, United Kingdom',55.948600,-3.199900),
    (11,NULL,6,'Barcelona','Sagrada Familia','Barcelona, Spain',41.403600,2.174400),
    (12,NULL,6,'Madrid','Plaza Mayor','Madrid, Spain',40.415500,-3.707400),
    (13,NULL,7,'Toronto','CN Tower','Toronto, Ontario, Canada',43.642600,-79.387100),
    (14,NULL,7,'Vancouver','Stanley Park','Vancouver, British Columbia, Canada',49.304300,-123.144300),
    (15,NULL,8,'Mexico City','Zócalo','Centro Histórico, Mexico City, Mexico',19.432600,-99.133200),
    (16,NULL,8,'Cancún','Hotel Zone','Zona Hotelera, Cancún, Mexico',21.161900,-86.851500),
    (17,NULL,9,'Rio de Janeiro','Christ the Redeemer','Rio de Janeiro, Brazil',-22.951900,-43.210500),
    (18,NULL,9,'São Paulo','Paulista Avenue','São Paulo, Brazil',-23.561400,-46.655900),
    (19,NULL,10,'Sydney','Sydney Opera House','Sydney, Australia',-33.856800,151.215300),
    (20,NULL,10,'Melbourne','Federation Square','Melbourne, Australia',-37.817900,144.969100),
    (21,NULL,11,'Bangkok','Grand Palace','Bangkok, Thailand',13.750000,100.491300),
    (22,NULL,11,'Phuket','Patong Beach','Patong Beach, Phuket, Thailand',7.896500,98.296600),
    (23,NULL,12,'Seoul','Gyeongbokgung Palace','Seoul, South Korea',37.579600,126.977000),
    (24,NULL,13,'Berlin','Brandenburg Gate','Berlin, Germany',52.516300,13.377700),
    (25,NULL,14,'Athens','Acropolis of Athens','Athens, Greece',37.971500,23.725700)
AS new
ON DUPLICATE KEY UPDATE
    trip_id = new.trip_id,
    country_id = new.country_id,
    name = new.name,
    location_name = new.location_name,
    address = new.address,
    latitude = new.latitude,
    longitude = new.longitude;