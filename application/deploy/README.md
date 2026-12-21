# Deployment

> The EC2 server has been retired and the deploy workflow is manual only. This guide describes the
> pipeline as it ran.

The site runs on an EC2 server behind **nginx**, serving the **built** frontend — a Vite bundle,
not the source directory.

- **Web root on server:** `/var/www/voyago/application/frontend/dist`
- **Entry file:** `index.html`
- **Repo that deploys:** `dy1an-nt/csc648-848-su26-project-sciber-dragons-05-backup2`

## How to deploy

Deploys run in CI, because the frontend has to be compiled and this instance does not have the
memory to do it.

A push to `master` touching `application/**` or the workflow triggers a deploy. That trigger did
not work for a long stretch — the workflow was never registered, because GitHub builds its
workflow list from the default branch and this repo's default was still the leftover `about`
branch. Setting the default to `master` fixed it; pushes have produced runs since.

You can also trigger a deploy by hand, which is worth doing whenever you are unsure whether a
change actually shipped:

```bash
gh workflow run deploy.yml -R dy1an-nt/csc648-848-su26-project-sciber-dragons-05-backup2 --ref master
```

The workflow builds the backend image to GHCR, builds the frontend and rsyncs `dist/` to
`dist.incoming` on the server, then runs `deploy.sh` over SSH. That script pulls the latest code,
reclaims disk if space is low, updates the containers, publishes the uploaded build by renaming it
into place, installs and validates the nginx config, reloads, and verifies.

Running `bash /var/www/voyago/application/deploy/deploy.sh` on the server still works for a
backend-only change, but it cannot update the frontend: with no `dist.incoming` present it keeps
whatever build is already published.

## Server access

```bash
ssh -i /PATH/TO/sciberdragonkey.pem ubuntu@18.221.127.14
```

The server pulls code over SSH with a read-only deploy key (`~/.ssh/voyago_deploy`) registered on
the repo. The repo is private, so anonymous `git pull` will not work.

## Rules

- **Never edit the nginx config on the server.** `deploy.sh` installs `nginx-voyago.conf` from the
  repo on every deploy and rolls back if `nginx -t` fails, so a change made directly on the box is
  overwritten by the next deploy. Edit the repo copy.
- **Never rename the entry file.** It is `index.html`, which nginx serves by default and which the
  SPA fallback points at. A custom name (like the old `VoyaGo.html`) breaks silently.
- **Never add `--volumes` to a Docker prune on this box.** That deletes `mysql_data` — the whole
  database. `deploy.sh` prunes on every deploy and deliberately omits it.
- **Frontend changes only reach production through a deploy.** They must be built and uploaded; a
  `git pull` on the server no longer ships them.

## Verification

`deploy.sh` checks its own work and fails the deploy if any of it is wrong: the site returns 200,
the hashed JS bundle referenced by `index.html` actually loads, an unknown path falls back to the
SPA, and `/api/health` reports a reachable database. A plain 200 on `index.html` is not proof —
that stays 200 over a white screen, which is exactly what a half-published build looks like.

If a deploy fails, its log names the failing check. On the server,
`sudo tail /var/log/nginx/error.log` and `docker compose logs --tail 50` cover most of the rest.
