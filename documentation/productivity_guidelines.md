# Productivity Guidelines

### Run code and pass test cases before pushing
 - Prevents the entire repo from crashing for the rest when pulled
    - ***DETAILS TBD***

### Deploy code locally before pushing
- Run and host it on localhost and make sure it works:
    ```bash
    # cd to frontend directory
    cd ~/.../application/Frontend

    # check dependencies are up to date
    npm install

    npm run dev
    ```
- Navigate to http://localhost:8000/ to verify your changes before pushing :-)
    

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

### *** WORK IN PROGRESS ***