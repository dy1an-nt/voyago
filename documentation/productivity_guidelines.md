# Productivity Guidelines

### *** All team members are expected to check Trello and Discord at least once a day for their respective tasks! ***
- This will become extremely important as we move onto M2 and M3 with feature implementation

## Trello Overview:
- Tasks are organized into cards, and each card must be assigned a team member to ensure consistency and organization.
- Each list of tasks is color-coded in order of priority, with RED being the highest priority.
- Each team member has a color label corresponding with their font color in writeups.   



## Developer Expectations
### Run code and pass test cases before pushing
 - Prevents the entire repo from crashing for the rest when pulled
    - ***DETAILS TBD***

### Deploy code locally before pushing
- Make sure to have `node_modules` installed locally first: 
    ```bash
    cd ~/.../application/Frontend
    npm install

    # check dependencies are up to date
    npm audit
    ```
    - This will install all dependencies outlined in `packages.json`
    - `npm audit` will alert you if you need to update dependencies or have vulnerabilities.
- Run and host it on localhost and make sure it works:
    ```bash
    # cd to frontend directory
    cd ~/.../application/Frontend
    npm run dev
    ```
- Navigate to http://localhost:8080/ to verify your changes before pushing :-)
- To end the port connection: `Ctrl-C`

 ### Instructions for updating server:
- SSH to Ubuntu server 
(see [SSH_config.md](https://github.com/sfsu-joseo/csc648-848-su26-project-sciber-dragons-05/blob/master/application/credentials/SSH_config.md) for details)
    ##### (Psst, set up your alias to avoid typing that long line!) ^^^
- From the home directory:
    ```bash
    cd /var/www/voyago
    git pull
    ```
#### NOTE: you will be required to enter GitHub credentials for the time being. This requires obtaining a personal access tokenwhich can be done in [GitHub settings](https://github.com/settings/tokens)
See the [Github Docs page](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) on how to set it up

Enter your username, then in place of your password, paste the token. If credentials are correct, the server will have sucessfully pulled and will be up-to-date with remote.
