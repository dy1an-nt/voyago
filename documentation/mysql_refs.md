# MySQL & VoyaGoDB Instructions

*This page will be updated as we progress through milestones*

We will be using MySQL Workbench v8.0 to create the ERD and database schema which can be downloaded here:
https://dev.mysql.com/downloads/workbench/

Continue with the default setup; ping Rosa on Discord if you have questions! 

## Accessing VoyaGoDB from MySQL Workbench
From the Workbench home page at the bottom-left corner, click on the plus button to add a MySQL Connection.

Currently, we cannot access the DB as `root`, so we will SSH and connect to DB as user `admin` with all privileges enabled.

### In the pop-up window, the following MUST be entered:

- **Connection Name:** your personal distinguisher from other connections
(ex. "`voyago`", "`csc648`", etc)

- **Connection Method:** Standard TCP/IP over SSH

- **SSH Hostname:** `3.141.244.65`

- **SSH Username:** `ubuntu`

- **SSH Password:** *LEAVE BLANK*

- **SSH Key File:** *Enter the path of our .pem file; see SSH_config.md for details* 

- **MySQL Hostname:** *Leave as is*

- **MySQL Server Port:** *Leave as is*

- **Username:** `admin`

- **Password:** *click `Store in Vault` and enter* `<CHECK DISCORD FOR CREDENTIALS>`

- **Default Schema:** *Leave blank*

### Your window should look almost exactly like this:
![ConnectionSetup.jpg](https://cdn.corenexis.com/files/b/6188888720.jpg)


***Make sure you click `Test Connection` first before clicking Ok***

Now, once the ERD is forward-engineered into a schema, we can view and manipulate all schema and query files within Workbench. 

## Accessing the ERD
On the left sidebar, click on the middle icon to access `Models`. Then click on the folder icon to open our VoyaGo Model, `voyagoERD.mwb`, which is stored in `./application/backend/VoyaGoDB`.

If successful, the ERD-priority1 diagram should open automatically along with the "Model Overview" (MySQLModel) tab. 
![AddModel.jpg](https://cdn.corenexis.com/f/ZpTg347Gr9x.png)

### ** PLEASE NOTE **
The .mwb is a BINARY FILE, which means Git cannot track diffs (line changes) between commits. ESPECIALLY HERE PLEASE be as detailed as possible where applicable when editing this file. <3
