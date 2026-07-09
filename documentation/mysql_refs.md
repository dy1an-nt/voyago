# MySQL & VoyaGoDB Instructions

*This page will be updated as we progress through milestones*

We will be using MySQL Workbench v8.0 to create the ERD and database schema which can be downloaded here:
https://dev.mysql.com/downloads/workbench/

We'll also be using DataGrip to manipulate the schema and query files:
https://www.jetbrains.com/datagrip/download/


Continue with the default setups; ping Rosa on Discord if you have questions! 

## Accessing VoyaGoDB from MySQL Workbench
From the Workbench home page at the bottom-left corner, click on the plus button to add a MySQL Connection.

### In the pop-up window, the following MUST be entered:

- **Connection Name:** your personal distinguisher from other connections
(ex. "`voyago`", "`csc648`", etc)

- **Connection Method:** Standard (TCP/IP)

- **Hostname:**
    - Mac/Linux users: `127.0.0.1` (standard localhost)
    - WSL users:
        - Run `hostname -I` anywhere in your WSL terminal 
        - Copy the first address output and paste to Hostname
        - Expect something like `172.xx.xx.xx`  


- **Port:** `3306` OR `3307` if connection attempt unsucessful 

- **Username:** `admin`

- **Password:** *click `Store in Vault` and enter* `<CHECK /backend/.env OR DISCORD FOR CREDENTIALS>`

- **Default Schema:** *Leave blank*

### Your window should look almost exactly like this:
![ConnectionSetup.jpg](https://cdn.corenexis.com/f/8iut9w83gJX.png)


***Make sure you click `Test Connection` first before clicking Ok***

Now, once the ERD is forward-engineered into a schema, we can view and manipulate all schema and query files within DataGrip. 

## Accessing the ERD
On the left sidebar, click on the middle icon to access `Models`. Then click on the folder icon to open our VoyaGo Model, `voyagoERD.mwb`, which is stored in `./application/backend/database`.

If successful, the ERD-priority1 diagram should open automatically along with the "Model Overview" (MySQLModel) tab. 
![AddModel.jpg](https://cdn.corenexis.com/f/ZpTg347Gr9x.png)

### ** PLEASE NOTE **
The .mwb is a BINARY FILE, which means Git cannot track diffs (line changes) between commits.

***PLEASE be as detailed in your commit message as possible when editing this file. <3***
