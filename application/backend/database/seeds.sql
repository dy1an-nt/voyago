-- VoyaGo seed data

-- Without this, the mysql client's default connection charset (not
-- necessarily utf8mb4) mangles multi-byte characters on import (e.g.
-- 'Cancún' -> 'CancÃºn'), even though the column charset is utf8mb4.
SET NAMES utf8mb4;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Currency`
-- Country.currency_code is now a FK into this table, so it must be seeded first.
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Currency`
    (`currency_code`, `currency_name`, `symbol`)
VALUES
    ('USD','US Dollar','$'),
    ('JPY','Japanese Yen','¥'),
    ('EUR','Euro','€'),
    ('GBP','British Pound','£'),
    ('CAD','Canadian Dollar','$'),
    ('MXN','Mexican Peso','$'),
    ('BRL','Brazilian Real','R$'),
    ('AUD','Australian Dollar','$'),
    ('THB','Thai Baht','฿'),
    ('KRW','South Korean Won','₩'),
    ('AED','UAE Dirham','د.إ')
AS new
ON DUPLICATE KEY UPDATE
    currency_name = new.currency_name,
    symbol = new.symbol;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Country`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Country`
    (`country_id`, `name`, `country_code`, `currency_code`)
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
    name = new.name,
    country_code = new.country_code,
    currency_code = new.currency_code;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`Destination`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Destination`
    (`destination_id`, `country_id`, `city`, `location_name`, `latitude`, `longitude`)
VALUES
    (1,1,'New York City','Manhattan',40.783100,-73.971200),
    (2,1,'San Francisco','Golden Gate Bridge',37.819900,-122.478300),
    (3,2,'Tokyo','Shibuya Crossing',35.659500,139.700500),
    (4,2,'Kyoto','Fushimi Inari Taisha',34.967100,135.772700),
    (5,3,'Paris','Eiffel Tower',48.858400,2.294500),
    (6,3,'Nice','Promenade des Anglais',43.695000,7.265000),
    (7,4,'Rome','Colosseum',41.890200,12.492200),
    (8,4,'Venice','Rialto Bridge',45.438000,12.335800),
    (9,5,'London','Big Ben',51.500700,-0.124600),
    (10,5,'Edinburgh','Edinburgh Castle',55.948600,-3.199900),
    (11,6,'Barcelona','Sagrada Familia',41.403600,2.174400),
    (12,6,'Madrid','Plaza Mayor',40.415500,-3.707400),
    (13,7,'Toronto','CN Tower',43.642600,-79.387100),
    (14,7,'Vancouver','Stanley Park',49.304300,-123.144300),
    (15,8,'Mexico City','Zócalo',19.432600,-99.133200),
    (16,8,'Cancún','Hotel Zone',21.161900,-86.851500),
    (17,9,'Rio de Janeiro','Christ the Redeemer',-22.951900,-43.210500),
    (18,9,'São Paulo','Paulista Avenue',-23.561400,-46.655900),
    (19,10,'Sydney','Sydney Opera House',-33.856800,151.215300),
    (20,10,'Melbourne','Federation Square',-37.817900,144.969100),
    (21,11,'Bangkok','Grand Palace',13.750000,100.491300),
    (22,11,'Phuket','Patong Beach',7.896500,98.296600),
    (23,12,'Seoul','Gyeongbokgung Palace',37.579600,126.977000),
    (24,13,'Berlin','Brandenburg Gate',52.516300,13.377700),
    (25,14,'Athens','Acropolis of Athens',37.971500,23.725700)
AS new
ON DUPLICATE KEY UPDATE
    country_id = new.country_id,
    city = new.city,
    location_name = new.location_name,
    latitude = new.latitude,
    longitude = new.longitude;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`DestinationSummary`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`DestinationSummary`
    (`summary_id`, `destination_id`, `summary`, `readiness_notes`, `picture_url`)
VALUES
    (1,1,'Manhattan is the cultural and financial heart of New York City, home to Central Park, Times Square, Broadway, and world-famous museums.','Expect heavy pedestrian traffic and extensive walking. Public transportation is the easiest way to navigate Manhattan.',NULL),
    (2,2,'The Golden Gate Bridge is San Francisco''s most recognizable landmark, offering scenic walking paths, panoramic bay views, and access to nearby parks.','Bring a jacket regardless of season, as the bridge is often windy and cool. Watch for bicycle traffic on pedestrian paths.',NULL),
    (3,3,'Shibuya Crossing is one of the busiest pedestrian intersections in the world, surrounded by shopping, restaurants, nightlife, and entertainment.','Crowds are heaviest during evenings and weekends. Keep personal belongings secure in busy areas.',NULL),
    (4,4,'Fushimi Inari Taisha is famous for thousands of vibrant red torii gates leading up Mount Inari, making it one of Kyoto''s most iconic shrines.','Wear comfortable walking shoes since the full shrine trail involves steep uphill walking.',NULL),
    (5,5,'The Eiffel Tower offers panoramic views of Paris from multiple observation decks and is one of the world''s most visited monuments.','Reserve tickets in advance whenever possible to reduce wait times during peak travel seasons.',NULL),
    (6,6,'The Promenade des Anglais stretches along Nice''s Mediterranean coastline and is popular for walking, cycling, beaches, and seaside dining.','Use sunscreen during warmer months and stay hydrated while exploring the waterfront.',NULL),
    (7,7,'The Colosseum is Rome''s most famous ancient amphitheater and a UNESCO World Heritage Site dating back nearly 2,000 years.','Purchase timed-entry tickets before arrival and expect extensive walking over uneven stone surfaces.',NULL),
    (8,8,'Rialto Bridge crosses Venice''s Grand Canal and is surrounded by historic markets, canals, and traditional Venetian architecture.','Crowds are busiest midday. Water taxis and vaporetto boats provide convenient transportation nearby.',NULL),
    (9,9,'Big Ben and the Palace of Westminster overlook the River Thames and represent one of London''s most recognizable historic districts.','The surrounding area is busy throughout the day. Walking and Underground stations provide excellent access.',NULL),
    (10,10,'Edinburgh Castle dominates the city skyline and showcases Scotland''s military history, crown jewels, and panoramic city views.','The castle sits atop steep terrain, so wear comfortable shoes and arrive early during festival season.',NULL),
    (11,11,'The Sagrada Família is Antoni Gaudí''s unfinished masterpiece and one of Barcelona''s most extraordinary architectural landmarks.','Purchase tickets online ahead of time to avoid long entry lines during tourist season.',NULL),
    (12,12,'Plaza Mayor is Madrid''s historic central square surrounded by restaurants, cafés, shops, and centuries-old architecture.','Many cultural events occur here throughout the year. Remain aware of crowds during festivals.',NULL),
    (13,13,'The CN Tower offers observation decks, glass floors, and panoramic views over Toronto and Lake Ontario.','Weather conditions may affect visibility from the observation deck. Advance reservations are recommended.',NULL),
    (14,14,'Stanley Park is Vancouver''s largest urban park, featuring beaches, forests, cycling paths, and scenic seawall views.','Cyclists and pedestrians share many pathways. Follow posted directional signs for safety.',NULL),
    (15,15,'The Zócalo is Mexico City''s historic central plaza surrounded by the National Palace, Metropolitan Cathedral, and cultural landmarks.','Large public gatherings may occur throughout the year. Stay aware of your surroundings in crowded areas.',NULL),
    (16,16,'Cancún''s Hotel Zone is home to luxury resorts, beaches, restaurants, shopping centers, and nightlife overlooking the Caribbean Sea.','Monitor weather conditions during hurricane season and stay hydrated in tropical climates.',NULL),
    (17,17,'Christ the Redeemer overlooks Rio de Janeiro from Corcovado Mountain, providing panoramic views of the city and coastline.','Purchase transportation tickets early and monitor weather since clouds may reduce visibility.',NULL),
    (18,18,'Paulista Avenue is São Paulo''s financial and cultural center, lined with museums, shopping, restaurants, and public events.','Traffic is heavy during weekdays. Walking and metro access are recommended.',NULL),
    (19,19,'The Sydney Opera House hosts world-renowned performances and offers guided tours overlooking Sydney Harbour.','Book performances or tours in advance during holiday seasons for best availability.',NULL),
    (20,20,'Federation Square is Melbourne''s central gathering place, hosting museums, restaurants, festivals, and outdoor events.','Events occur throughout the year. Check the local schedule before visiting.',NULL),
    (21,21,'The Grand Palace served as the official residence of Thai kings and remains one of Bangkok''s most important cultural landmarks.','Visitors must wear clothing that covers shoulders and knees to enter temple grounds.',NULL),
    (22,22,'Patong Beach is Phuket''s busiest beach, offering swimming, nightlife, shopping, restaurants, and water sports.','Observe beach safety flags before swimming and avoid strong currents during monsoon season.',NULL),
    (23,23,'Gyeongbokgung Palace is Seoul''s largest royal palace and features historic architecture, museums, and ceremonial guard changes.','Free guided tours are available in several languages. Wear comfortable shoes while exploring palace grounds.',NULL),
    (24,24,'The Brandenburg Gate is Berlin''s most recognizable monument and symbolizes German unity and European history.','The surrounding plaza is pedestrian-friendly and frequently hosts public celebrations.',NULL),
    (25,25,'The Acropolis of Athens preserves some of Ancient Greece''s most significant monuments, including the Parthenon.','Wear sturdy footwear since marble surfaces can become slippery, especially during hot weather.',NULL)
AS new
ON DUPLICATE KEY UPDATE
    summary = new.summary,
    readiness_notes = new.readiness_notes,
    picture_url = NULL;

-- -----------------------------------------------------
-- Seed data for `VoyaGoDB`.`TripStatus`
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.TripStatus
    (trip_status_id, status)
VALUES
    (1, 'Planning'),
    (2, 'In Progress'),
    (3, 'Upcoming'),
    (4, 'Completed')
AS new;


-- -----------------------------------------------------
-- ADDING USER `professor` AS PART OF DOCKER INIT
-- -----------------------------------------------------
CREATE USER IF NOT EXISTS 'professor'@'%' IDENTIFIED BY '';
    GRANT SELECT ON *.* TO 'professor'@'%';

    GRANT SELECT, CREATE, ALTER
    ON VoyaGoDB.* TO 'professor'@'%';

FLUSH PRIVILEGES;
