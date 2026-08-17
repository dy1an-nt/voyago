# Instructions for Accessing VoyaGo Database 
*These instructions are subject to change.* 

### Milestone 2 Version 2
After adding Docker containers to our application, we are no longer accessing our MySQL server through the EC2 instance (where we SSH)

**Instructions to access MySQL shell from Docker container:**
First, SSH into our EC2 instance (see SSH_config.md)
Once connected:
```
cd /var/www/voyago/application
docker compose exec mysql mysql -u professor VoyaGoDB 
```
Note that these are the only permissions available for this user, but all tables can be viewed/accessed
```
+------------------------------------------------------------------+
| Grants for professor@%                                           |
+------------------------------------------------------------------+
| GRANT SELECT ON *.* TO `professor`@`%`                           |
| GRANT SELECT, CREATE, ALTER ON `VoyaGoDB`.* TO `professor`@`%`   |
+------------------------------------------------------------------+
```
Test commands: 
```
SELECT destination_id, country_id, city, location_name FROM Destination;
SELECT * FROM Country;

SELECT * FROM Traveler;
```

**To verify a registered account:** after signing up on the site (http://18.221.127.14), run
`SELECT username, email, created_at FROM Traveler;` — your account should appear.

*Note: redeploys that change the database schema/seed files reset the database
(user-created accounts are cleared), so verify your account soon after registering.*

### Navigating VoyaGoDB

- To view all databases in MySQL server:
     - `SHOW DATABASES;`

- To access VoyaGoDB:
     - `USE VoyaGoDB;`

- To view all tables:
     - `SHOW TABLES;`


---
# DEPRECATED; DO NOT FOLLOW


### Milestone 1 Version 1 

**Instructions:**

- To connect to the database: 

     - `sudo mysql -u root`

- To check MySQL server status:

    - `sudo service mysql status`

- To restart MySQL server: 
     - `sudo service mysql restart`  
    