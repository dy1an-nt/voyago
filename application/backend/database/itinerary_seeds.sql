-- Sample Itinerary-related seed data before connection to APIs,
-- !! ONLY RUN AFTER destination_seeds !!

-- without this, the mysql client's default connection charset (not
-- necessarily utf8mb4) mangles multibyte characters on import (e.g.
-- 'Cancún' -> 'CancÃºn'), even though the column charset is utf8mb4.
SET NAMES utf8mb4;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`PointOfInterest`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`PointOfInterest`
    (`poi_id`, `destination_id`, `name`, `poi_type`, `description`, `address`, `latitude`, `longitude`, `estimated_cost`, `currency_code`)
VALUES
    (1,1,'Katz''s Delicatessen','Food Stop','Classic New York deli known for pastrami sandwiches.','205 E Houston St, New York, NY',40.722300,-73.987400,25.00,'USD'),
    (2,3,'Ichiran Shibuya','Food Stop','Popular ramen restaurant near Shibuya Crossing.','1 Chome-22-7 Jinnan, Shibuya City, Tokyo',35.661300,139.700600,1500.00,'JPY'),
    (3,5,'Le Relais de l''Entrecôte','Food Stop','Paris restaurant known for steak-frites.','15 Rue Marbeuf, Paris',48.866100,2.304700,35.00,'EUR'),
    (4,7,'Taverna dei Fori Imperiali','Food Stop','Traditional Roman restaurant near the Colosseum.','Via della Madonna dei Monti, Rome',41.894500,12.489900,30.00,'EUR'),
    (5,11,'El Nacional','Food Stop','Barcelona food hall with regional Spanish cuisine.','Passeig de Gràcia, Barcelona',41.391800,2.165000,28.00,'EUR'),
    (6,13,'St. Lawrence Market','Food Stop','Historic Toronto market with prepared foods and vendors.','93 Front St E, Toronto',43.648700,-79.371500,20.00,'CAD'),
    (7,15,'El Cardenal','Food Stop','Traditional Mexican restaurant near the historic center.','Calle de la Palma 23, Mexico City',19.435200,-99.135100,350.00,'MXN'),
    (8,19,'Opera Bar','Food Stop','Harbourfront dining beside the Sydney Opera House.','Macquarie St, Sydney',-33.857200,151.215100,35.00,'AUD'),
    (9,21,'Thip Samai','Food Stop','Bangkok restaurant famous for pad thai.','313 Maha Chai Rd, Bangkok',13.752700,100.504900,250.00,'THB'),
    (10,23,'Tosokchon Samgyetang','Food Stop','Seoul restaurant known for ginseng chicken soup.','5 Jahamun-ro 5-gil, Seoul',37.577700,126.971700,20000.00,'KRW'),
    (11,1,'The Plaza Hotel','Accommodation','Historic luxury hotel near Central Park.','768 5th Ave, New York, NY',40.764500,-73.974500,750.00,'USD'),
    (12,3,'Shibuya Excel Hotel Tokyu','Accommodation','Hotel connected to Shibuya Station.','1 Chome-12-2 Dogenzaka, Tokyo',35.658600,139.700600,30000.00,'JPY'),
    (13,5,'Pullman Paris Tour Eiffel','Accommodation','Hotel near the Eiffel Tower.','18 Avenue De Suffren, Paris',48.855600,2.292600,320.00,'EUR'),
    (14,7,'Hotel Capo d’Africa','Accommodation','Hotel near the Colosseum.','Via Capo d’Africa 54, Rome',41.889900,12.496400,220.00,'EUR'),
    (15,9,'St. Ermin''s Hotel','Accommodation','Central London hotel near Westminster.','2 Caxton St, London',51.498600,-0.134100,300.00,'GBP'),
    (16,11,'Hotel Barcelona Catedral','Accommodation','Central hotel near the Gothic Quarter.','Carrer dels Capellans, Barcelona',41.385200,2.176300,210.00,'EUR'),
    (17,13,'Fairmont Royal York','Accommodation','Historic hotel in downtown Toronto.','100 Front St W, Toronto',43.645900,-79.381400,280.00,'CAD'),
    (18,16,'Hyatt Ziva Cancun','Accommodation','Beachfront resort in Cancún Hotel Zone.','Punta Cancun, Zona Hotelera, Cancún',21.134400,-86.746300,450.00,'MXN'),
    (19,19,'Park Hyatt Sydney','Accommodation','Luxury hotel overlooking Sydney Harbour.','7 Hickson Rd, Sydney',-33.856700,151.215200,950.00,'AUD'),
    (20,22,'Holiday Inn Resort Phuket','Accommodation','Resort near Patong Beach.','52 Thawewong Rd, Phuket',7.891900,98.295600,4500.00,'THB'),
    (21,1,'Central Park','Attraction','Large urban park with walking paths, lawns, lakes, and museums nearby.','Central Park, New York, NY',40.782900,-73.965400,0.00,'USD'),
    (22,2,'Golden Gate Bridge Welcome Center','Attraction','Visitor area for viewing and learning about the bridge.','Golden Gate Bridge, San Francisco, CA',37.807800,-122.475000,0.00,'USD'),
    (23,4,'Fushimi Inari Torii Gates','Attraction','Famous shrine trail lined with thousands of torii gates.','68 Fukakusa Yabunouchicho, Kyoto',34.967100,135.772700,0.00,'JPY'),
    (24,5,'Eiffel Tower Summit','Attraction','Observation decks with panoramic views of Paris.','Champ de Mars, Paris',48.858400,2.294500,36.00,'EUR'),
    (25,7,'Colosseum Arena Floor','Attraction','Ancient amphitheater and archaeological site in Rome.','Piazza del Colosseo, Rome',41.890200,12.492200,24.00,'EUR'),
    (26,10,'Edinburgh Castle Tour','Attraction','Historic fortress with museums and city views.','Castlehill, Edinburgh',55.948600,-3.199900,19.50,'GBP'),
    (27,13,'CN Tower Observation Deck','Attraction','Observation deck with glass floor and skyline views.','290 Bremner Blvd, Toronto',43.642600,-79.387100,43.00,'CAD'),
    (28,17,'Christ the Redeemer Viewing Platform','Attraction','Iconic statue and mountain viewpoint over Rio de Janeiro.','Parque Nacional da Tijuca, Rio de Janeiro',-22.951900,-43.210500,94.00,'BRL'),
    (29,21,'Grand Palace Temple Complex','Attraction','Historic royal palace and temple grounds.','Na Phra Lan Rd, Bangkok',13.750000,100.491300,500.00,'THB'),
    (30,25,'Parthenon and Acropolis Site','Attraction','Ancient Greek monuments on the Acropolis hill.','Acropolis, Athens',37.971500,23.725700,20.00,'EUR'),
    (31,3,'Shibuya 109','Shop','Iconic fashion shopping mall near Shibuya Crossing.','2 Chome-29-1 Dogenzaka, Tokyo',35.659400,139.699500,0.00,'JPY'),
    (32,5,'Galeries Lafayette Haussmann','Shop','Historic Paris department store.','40 Boulevard Haussmann, Paris',48.873800,2.332000,0.00,'EUR'),
    (33,8,'Rialto Market','Shop','Traditional market area near Rialto Bridge.','Campo de la Pescaria, Venice',45.439200,12.335900,0.00,'EUR'),
    (34,9,'Covent Garden Market','Shop','Shopping and dining district in central London.','Covent Garden, London',51.511700,-0.123900,0.00,'GBP'),
    (35,12,'Mercado de San Miguel','Shop','Historic Madrid market with food and specialty vendors.','Plaza de San Miguel, Madrid',40.415400,-3.708900,0.00,'EUR'),
    (36,14,'Granville Island Public Market','Shop','Vancouver public market with food and artisan vendors.','1669 Johnston St, Vancouver',49.272200,-123.135800,0.00,'CAD'),
    (37,16,'La Isla Shopping Village','Shop','Open-air shopping center in Cancún Hotel Zone.','Blvd. Kukulcan Km 12.5, Cancún',21.111500,-86.763500,0.00,'MXN'),
    (38,18,'Shopping Cidade São Paulo','Shop','Shopping center on Paulista Avenue.','Av. Paulista 1230, São Paulo',-23.563500,-46.652600,0.00,'BRL'),
    (39,20,'Queen Victoria Market','Shop','Large Melbourne market with food, goods, and souvenirs.','Queen St, Melbourne',-37.806800,144.956800,0.00,'AUD'),
    (40,24,'Mall of Berlin','Shop','Large shopping mall near Potsdamer Platz.','Leipziger Platz 12, Berlin',52.510500,13.379900,0.00,'EUR')
AS new
ON DUPLICATE KEY UPDATE
    `destination_id` = new.`destination_id`,
    `name` = new.`name`,
    `poi_type` = new.`poi_type`,
    `description` = new.`description`,
    `address` = new.`address`,
    `latitude` = new.`latitude`,
    `longitude` = new.`longitude`,
    `estimated_cost` = new.`estimated_cost`,
    `currency_code` = new.`currency_code`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`FoodStop`
-- ISA subtype of PointOfInterest. poi_id is both PK and FK.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`FoodStop`
    (`poi_id`, `cuisine_type`, `price_level`)
VALUES
    (1,'American Deli','Medium'),
    (2,'Ramen','Medium'),
    (3,'French','High'),
    (4,'Italian','Medium'),
    (5,'Spanish','Medium'),
    (6,'Market Food','Medium'),
    (7,'Mexican','Medium'),
    (8,'Australian','High'),
    (9,'Thai','Low'),
    (10,'Korean','Medium')
AS new
ON DUPLICATE KEY UPDATE
    `cuisine_type` = new.`cuisine_type`,
    `price_level` = new.`price_level`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Accommodation`
-- ISA subtype of PointOfInterest. poi_id is both PK and FK.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Accommodation`
    (`poi_id`, `accommodation_type`, `nightly_rate`, `rooms_available`)
VALUES
    (11,'Hotel',750.00,25),
    (12,'Hotel',30000.00,40),
    (13,'Hotel',320.00,35),
    (14,'Hotel',220.00,20),
    (15,'Hotel',300.00,30),
    (16,'Hotel',210.00,28),
    (17,'Hotel',280.00,45),
    (18,'Resort',450.00,60),
    (19,'Hotel',950.00,18),
    (20,'Resort',4500.00,55)
AS new
ON DUPLICATE KEY UPDATE
    `accommodation_type` = new.`accommodation_type`,
    `nightly_rate` = new.`nightly_rate`,
    `rooms_available` = new.`rooms_available`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Attraction`
-- ISA subtype of PointOfInterest. poi_id is both PK and FK.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Attraction`
    (`poi_id`, `attraction_type`, `admission_fee`)
VALUES
    (21,'Park',0.00),
    (22,'Landmark',0.00),
    (23,'Shrine',0.00),
    (24,'Observation Deck',36.00),
    (25,'Historic Site',24.00),
    (26,'Castle',19.50),
    (27,'Observation Deck',43.00),
    (28,'Landmark',94.00),
    (29,'Palace',500.00),
    (30,'Archaeological Site',20.00)
AS new
ON DUPLICATE KEY UPDATE
    `attraction_type` = new.`attraction_type`,
    `admission_fee` = new.`admission_fee`;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Shop`
-- ISA subtype of PointOfInterest. poi_id is both PK and FK.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Shop`
    (`poi_id`, `shop_type`)
VALUES
    (31,'Fashion Mall'),
    (32,'Department Store'),
    (33,'Market'),
    (34,'Shopping District'),
    (35,'Market'),
    (36,'Public Market'),
    (37,'Shopping Village'),
    (38,'Shopping Center'),
    (39,'Public Market'),
    (40,'Shopping Mall')
AS new
ON DUPLICATE KEY UPDATE
    `shop_type` = new.`shop_type`;