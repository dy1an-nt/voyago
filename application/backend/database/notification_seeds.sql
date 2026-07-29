-- Sample Notification seed data for demos.
--
-- Travelers are created by registration, not by a seed file, so there are no
-- fixed traveler_ids to hard-code against. Every insert below is driven by a
-- SELECT over whatever Travelers/Trips already exist, and guarded by a NOT
-- EXISTS on the title so the file can be re-run without duplicating rows.
--
-- !! run AFTER at least one account has been registered, otherwise it inserts
--    nothing (which is harmless) !!

SET NAMES utf8mb4;

-- -----------------------------------------------------
-- Account-level notifications (one per traveler)
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Notification`
    (`traveler_id`, `trip_id`, `notification_type`, `title`, `message`, `is_read`, `issued_at`)
SELECT
    t.`traveler_id`,
    NULL,
    'General',
    'Welcome to VoyaGo',
    'Start by picking a destination, then build an itinerary and set a budget for your first trip.',
    0,
    NOW() - INTERVAL 3 HOUR
FROM `VoyaGoDB`.`Traveler` t
WHERE NOT EXISTS (
    SELECT 1 FROM `VoyaGoDB`.`Notification` n
    WHERE n.`traveler_id` = t.`traveler_id` AND n.`title` = 'Welcome to VoyaGo'
);

INSERT INTO `VoyaGoDB`.`Notification`
    (`traveler_id`, `trip_id`, `notification_type`, `title`, `message`, `is_read`, `issued_at`)
SELECT
    t.`traveler_id`,
    NULL,
    'Health Reminder',
    'Check vaccination requirements early',
    'Some destinations require vaccinations several weeks before departure. Review the health requirements for your destination before booking.',
    0,
    NOW() - INTERVAL 1 DAY
FROM `VoyaGoDB`.`Traveler` t
WHERE NOT EXISTS (
    SELECT 1 FROM `VoyaGoDB`.`Notification` n
    WHERE n.`traveler_id` = t.`traveler_id` AND n.`title` = 'Check vaccination requirements early'
);

-- -----------------------------------------------------
-- Trip-scoped notifications (one per existing trip)
-- -----------------------------------------------------
INSERT INTO `VoyaGoDB`.`Notification`
    (`traveler_id`, `trip_id`, `notification_type`, `title`, `message`, `is_read`, `issued_at`)
SELECT
    tr.`trip_owner`,
    tr.`trip_id`,
    'Trip Status',
    CONCAT(tr.`name`, ' itinerary is ready to review'),
    'Your itinerary has been generated. Review the schedule, transport, and budget breakdown.',
    0,
    NOW() - INTERVAL 30 MINUTE
FROM `VoyaGoDB`.`Trip` tr
WHERE NOT EXISTS (
    SELECT 1 FROM `VoyaGoDB`.`Notification` n
    WHERE n.`trip_id` = tr.`trip_id`
      AND n.`title` = CONCAT(tr.`name`, ' itinerary is ready to review')
);

INSERT INTO `VoyaGoDB`.`Notification`
    (`traveler_id`, `trip_id`, `notification_type`, `title`, `message`, `is_read`, `issued_at`, `read_at`)
SELECT
    tr.`trip_owner`,
    tr.`trip_id`,
    'Advisory Change',
    CONCAT('Travel advisory updated for ', tr.`name`),
    'The safety advisory level for one of your destinations changed. Open the trip to see the current guidance.',
    1,
    NOW() - INTERVAL 4 DAY,
    NOW() - INTERVAL 3 DAY
FROM `VoyaGoDB`.`Trip` tr
WHERE NOT EXISTS (
    SELECT 1 FROM `VoyaGoDB`.`Notification` n
    WHERE n.`trip_id` = tr.`trip_id`
      AND n.`title` = CONCAT('Travel advisory updated for ', tr.`name`)
);
