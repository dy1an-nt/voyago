# Deployment

The site runs on an EC2 server behind **nginx**, serving the static frontend
from `application/frontend`.

- **Live URL:** http://18.221.127.14
- **Web root on server:** `/var/www/voyago/application/frontend`
- **Entry file:** `index.html` 

## How to deploy

1. SSH into the server:
   ```bash
   ssh -i /PATH/TO/sciberdragonkey.pem ubuntu@18.221.127.14
   ```
2. Run the deploy script:
   ```bash
   bash /var/www/voyago/application/deploy/deploy.sh
   ```
3. The script ends by checking the site returns `200 OK`. If it prints a
   warning, the deploy did not fully succeed check `sudo tail /var/log/nginx/error.log`.


## Rules that prevent the 403 we hit before

- **Never rename the entry file.** It is `index.html`. nginx serves that by
  default; a custom name (like the old `VoyaGo.html`) silently breaks when the
  file is renamed in the repo.
- **The nginx config lives in the repo.** Don't edit the server config
  without mirroring the change in `nginx-voyago.conf`.
- **Always verify after deploying.** `deploy.sh` does this for you.
