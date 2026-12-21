# Deployment

VoyaGo ran on a single AWS EC2 instance. The server has been retired, so the
[deploy workflow](../../.github/workflows/deploy.yml) is manual only. This is how it worked.

## Pipeline

While the server was live, every push to `master` that touched the application ran three jobs:

1. **Backend image:** build it and push it to GitHub Container Registry.
2. **Frontend bundle:** build it and rsync it to a staging folder on the server.
3. **Deploy:** connect over SSH and run [`deploy.sh`](deploy.sh).

Both builds ran in CI because the instance didn't have enough memory to run them.

## What `deploy.sh` does

- Frees disk space first if an image pull might not fit.
- Backs up the database before a schema change resets it. Seed-only changes are applied in place.
- Publishes the frontend by renaming the finished upload, so nginx never serves a partial build.
- Installs [`nginx-voyago.conf`](nginx-voyago.conf), and restores the previous config if `nginx -t` fails.
- Verifies the result: the JavaScript bundle loads, deep links reach the app, and `/api/health` can reach the database.

A 200 from the home page isn't enough, because `index.html` still returns 200 when the app is a blank screen.

## Running it on a new server

The workflow needs the `EC2_HOST`, `EC2_USER`, and `EC2_SSH_KEY` repository secrets. The server needs
Docker, nginx, a clone at `/var/www/voyago`, and `application/backend/.env` with real secrets.
Set `server_name` in the nginx config if other sites share the server.
