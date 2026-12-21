#!/usr/bin/env bash
#
# Deploy the VoyaGo frontend + backend on the EC2 server.
# Run this ON the server (ssh in first), from anywhere:
#   bash /var/www/voyago/application/deploy/deploy.sh
#
# What it does:
#   1. Pulls the latest code
#   2. Pulls the prebuilt backend image (built by CI) and (re)starts the
#      mysql + backend containers via Docker Compose
#   3. Database file handling depends on what changed in this pull:
#        - schema.sql changed: schema.sql is a DROP+CREATE script (that's how
#          MySQL Workbench forward-engineers it), so it can only be safely
#          (re)applied against an empty volume - it is NOT safe to run against
#          a live database with existing rows. In this case the script
#          mysqldumps the current database to ~/voyago-db-backups/ on this
#          server, then resets the mysql volume (down -v) so schema.sql and
#          the seed files re-run against a fresh database. This destroys all
#          existing rows (accounts, trips, etc.), so it should only happen
#          when the schema itself actually changes.
#        - only seed files changed (schema.sql unchanged): the seed files are
#          idempotent (ON DUPLICATE KEY UPDATE), so they're piped directly
#          into the running mysql container instead of resetting the volume.
#          This refreshes reference/lookup data while leaving live rows
#          (Traveler/Trip/Itinerary/Budget/Expense, etc.) intact.
#   4. Installs the repo's nginx config, validating it BEFORE it takes effect
#      and rolling back if it fails
#   5. Reloads nginx only if the config is valid
#   6. Verifies the frontend responds with 200 OK
#   7. Verifies GET /api/health reports the DB as reachable
#
# The backend image is built in GitHub Actions and pushed to GHCR instead of
# being built on this (memory-constrained) instance. GHCR_USER/GHCR_TOKEN are
# injected by the deploy workflow for the registry login below.
#
# If any step fails, the script stops (set -e) so a broken deploy
# never silently goes live.

set -euo pipefail

REPO_DIR="/var/www/voyago"
APP_DIR="$REPO_DIR/application"
SITE_URL="${SITE_URL:-http://localhost}"
HEALTH_URL="$SITE_URL/api/health"
# A backend image pull needs the new layers unpacked while the old image is
# still resident - on this instance's small root volume that's come within a
# few MB of failing mid-pull, which leaves a half-written containerd ingest
# behind. Fail clearly before that happens instead.
MIN_FREE_KB=512000
# How many pre-schema-change database dumps to keep in ~/voyago-db-backups.
KEEP_BACKUPS=5

if [ -z "${DEPLOY_REEXECED:-}" ]; then
  PRE_PULL_COMMIT="$(git -C "$REPO_DIR" rev-parse HEAD)"

  echo "==> Pulling latest code"
  git -C "$REPO_DIR" pull --ff-only

  # This script just rewrote itself via the pull above. A bash process reads
  # its script from disk as it goes, so continuing in this same process can
  # execute a corrupted mix of the old and new file. Re-exec the freshly
  # pulled copy in a new process before doing anything else, carrying the
  # pre-pull commit forward so we can still diff against it afterward.
  echo "==> Re-executing updated deploy script"
  exec env DEPLOY_REEXECED=1 PRE_PULL_COMMIT="$PRE_PULL_COMMIT" bash "$APP_DIR/deploy/deploy.sh"
fi

echo "==> Logging in to GHCR"
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin

# Never add --volumes: that would delete mysql_data, i.e. the entire database.
# Without it this only removes stopped containers, unused images, and build
# cache - all of which are re-pullable.
reclaim_disk() {
  docker system prune -af
}

free_kb() {
  df --output=avail -k / | tail -1 | tr -d ' '
}

echo "==> Checking free disk space"
if [ "$(free_kb)" -lt "$MIN_FREE_KB" ]; then
  # Low disk used to abort the deploy and wait for a human. The cleanup that
  # human would run is mechanical, so do it here and only fail if it wasn't
  # enough - a full disk should not need a person at 2am to unblock a deploy.
  echo "==> Low disk (only $(free_kb)KB free) - reclaiming before the pull"
  reclaim_disk

  if [ "$(free_kb)" -lt "$MIN_FREE_KB" ]; then
    echo "ERROR: still only $(free_kb)KB free on / after cleanup (need ${MIN_FREE_KB}KB)." >&2
    echo "This is no longer routine buildup - something is genuinely oversized." >&2
    echo "Investigate: sudo du -xhd1 / | sort -h | tail, docker system df, du -sh ~/voyago-db-backups" >&2
    exit 1
  fi
  echo "==> Reclaimed to $(free_kb)KB free"
fi

echo "==> Pulling latest images"
docker compose -f "$APP_DIR/docker-compose.yml" pull

SCHEMA_CHANGED=false
SEEDS_CHANGED=false
if ! git -C "$REPO_DIR" diff --quiet "$PRE_PULL_COMMIT" HEAD -- application/backend/database/schema.sql; then
  SCHEMA_CHANGED=true
fi
if ! git -C "$REPO_DIR" diff --quiet "$PRE_PULL_COMMIT" HEAD -- application/backend/database/lookup_seeds.sql application/backend/database/destination_seeds.sql application/backend/database/itinerary_seeds.sql application/backend/database/health_safety_seeds.sql application/backend/database/notification_seeds.sql; then
  SEEDS_CHANGED=true
fi

if [ "$SCHEMA_CHANGED" = true ]; then
  echo "==> schema.sql changed - resetting the DB volume and reseeding"
  echo "WARNING: this destroys all existing rows (accounts, trips, etc.)" >&2

  if docker compose -f "$APP_DIR/docker-compose.yml" exec -T mysql true 2>/dev/null; then
    echo "==> Backing up database before reset"
    BACKUP_DIR="$HOME/voyago-db-backups"
    mkdir -p "$BACKUP_DIR"
    BACKUP_FILE="$BACKUP_DIR/$(date +%Y%m%d-%H%M%S).sql.gz"
    DB_PW="$(grep -m1 '^MYSQL_ROOT_PASSWORD=' "$APP_DIR/backend/.env" | cut -d= -f2-)"
    DB_NAME="$(grep -m1 '^DB_NAME=' "$APP_DIR/backend/.env" | cut -d= -f2-)"
    # set -o pipefail is active, so a mysqldump failure still fails the deploy
    # rather than being masked by gzip's exit status.
    docker compose -f "$APP_DIR/docker-compose.yml" exec -T mysql \
      mysqldump --default-character-set=utf8mb4 -u root -p"$DB_PW" "$DB_NAME" | gzip > "$BACKUP_FILE"
    echo "Backup saved to $BACKUP_FILE"

    # These are only written on a schema change, but nothing ever deleted them
    # and they accumulate on the root volume forever. Keep the newest few:
    # older dumps describe a schema this code can no longer restore into.
    ls -1t "$BACKUP_DIR"/*.sql.gz "$BACKUP_DIR"/*.sql 2>/dev/null \
      | tail -n +"$((KEEP_BACKUPS + 1))" \
      | xargs -r rm -f --
    echo "Retaining the $KEEP_BACKUPS most recent backups in $BACKUP_DIR"
  else
    echo "==> No running mysql container to back up - skipping (first deploy?)"
  fi

  docker compose -f "$APP_DIR/docker-compose.yml" down -v
  docker compose -f "$APP_DIR/docker-compose.yml" up -d
elif [ "$SEEDS_CHANGED" = true ]; then
  echo "==> Seed file(s) changed (schema unchanged) - re-applying seeds live, keeping existing data"
  docker compose -f "$APP_DIR/docker-compose.yml" up -d

  DB_PW="$(grep -m1 '^MYSQL_ROOT_PASSWORD=' "$APP_DIR/backend/.env" | cut -d= -f2-)"
  DB_NAME="$(grep -m1 '^DB_NAME=' "$APP_DIR/backend/.env" | cut -d= -f2-)"

  echo "==> Waiting for mysql to accept connections"
  for i in $(seq 1 20); do
    if docker compose -f "$APP_DIR/docker-compose.yml" exec -T mysql \
      mysqladmin ping -u root -p"$DB_PW" --silent 2>/dev/null; then
      break
    fi
    sleep 3
  done

  for f in lookup_seeds destination_seeds itinerary_seeds health_safety_seeds notification_seeds; do
    echo "==> Re-applying $f.sql"
    docker compose -f "$APP_DIR/docker-compose.yml" exec -T mysql \
      mysql -u root -p"$DB_PW" "$DB_NAME" < "$APP_DIR/backend/database/$f.sql"
  done
else
  echo "==> No database file changes - starting containers, keeping existing data"
  docker compose -f "$APP_DIR/docker-compose.yml" up -d
fi

# `docker image prune -f` only removed *dangling* images, which left superseded
# backend tags, exited containers, and build cache to accumulate between
# deploys. This reclaims all of it; everything removed is re-pullable from GHCR.
echo "==> Cleaning up unused Docker data"
reclaim_disk

echo "==> Disk after deploy: $(df -h --output=avail / | tail -1 | tr -d ' ') free on /"

# The frontend is a compiled Vite bundle now, and this instance does not have
# the memory to run that build (the same reason the backend image is built in
# CI). The deploy workflow builds it and rsyncs the output to dist.incoming;
# publishing is a directory rename here so a partially uploaded build is never
# the thing nginx is serving. A deploy with no upload - a backend-only change,
# or a manual run of this script - keeps the current frontend.
FRONTEND_DIR="$APP_DIR/frontend"
if [ -d "$FRONTEND_DIR/dist.incoming" ]; then
  echo "==> Publishing uploaded frontend build"
  rm -rf "$FRONTEND_DIR/dist.old"
  if [ -d "$FRONTEND_DIR/dist" ]; then
    mv "$FRONTEND_DIR/dist" "$FRONTEND_DIR/dist.old"
  fi
  mv "$FRONTEND_DIR/dist.incoming" "$FRONTEND_DIR/dist"
  rm -rf "$FRONTEND_DIR/dist.old"
else
  echo "==> No frontend build uploaded - keeping the currently published one"
fi

if [ ! -f "$FRONTEND_DIR/dist/index.html" ]; then
  echo "ERROR: $FRONTEND_DIR/dist/index.html is missing - nginx has nothing to serve." >&2
  echo "Run the deploy workflow (it builds and uploads the frontend), or build" >&2
  echo "locally and rsync application/frontend/dist/ to $FRONTEND_DIR/dist.incoming/" >&2
  exit 1
fi

# The live config has to match the repo copy, and mirroring it by hand is the
# standing instruction at the top of nginx-voyago.conf. A deploy that changes
# the web root is exactly when forgetting that step hurts, and exactly when a
# human is least likely to remember, so install it here. nginx -t still gates
# the reload, and a config that fails validation is rolled back rather than
# left in place to break the next reload.
NGINX_SITE=/etc/nginx/sites-available/voyago
echo "==> Installing nginx config"
if [ -f "$NGINX_SITE" ]; then
  sudo cp "$NGINX_SITE" "$NGINX_SITE.bak"
fi
sudo cp "$APP_DIR/deploy/nginx-voyago.conf" "$NGINX_SITE"

echo "==> Validating nginx config"
if ! sudo nginx -t; then
  echo "ERROR: nginx config from the repo failed validation - restoring previous." >&2
  if [ -f "$NGINX_SITE.bak" ]; then
    sudo cp "$NGINX_SITE.bak" "$NGINX_SITE"
  fi
  exit 1
fi

echo "==> Reloading nginx"
sudo systemctl reload nginx

echo "==> Verifying frontend responds"
status=$(curl -s -o /dev/null -w '%{http_code}' "$SITE_URL")
if [ "$status" = "200" ]; then
  echo "OK: $SITE_URL returned $status"
else
  echo "WARNING: $SITE_URL returned $status (expected 200)" >&2
  exit 1
fi

# A 200 on index.html only proves a file exists. It stays 200 when the hashed
# bundle it points at was never published - which is exactly what a broken
# frontend deploy looks like from the outside: a white screen behind a 200.
echo "==> Verifying the built bundle is actually served"
# `systemctl reload` returns before the new config is actually serving: old
# workers keep handling requests until they cycle. Checking immediately raced
# that and read the previous root, so retry rather than judge the deploy on
# whichever worker answered first.
#
# The trailing `|| true` is load-bearing under `set -o pipefail`. When grep
# matches nothing it exits 1, pipefail reports the pipeline as failed, and
# set -e exits the script - silently, before the check below can say what was
# wrong. The emptiness check, not the pipeline status, is the test here.
ASSET_PATH=""
for i in $(seq 1 10); do
  ASSET_PATH=$(curl -s "$SITE_URL" | grep -o '/assets/[^"]*\.js' | head -1 || true)
  if [ -n "$ASSET_PATH" ]; then
    break
  fi
  sleep 2
done
if [ -z "$ASSET_PATH" ]; then
  echo "ERROR: no /assets/*.js reference in index.html after 20s." >&2
  echo "nginx is serving something other than the published build - check that" >&2
  echo "root points at application/frontend/dist in nginx-voyago.conf." >&2
  exit 1
fi
asset_status=$(curl -s -o /dev/null -w '%{http_code}' "$SITE_URL$ASSET_PATH")
if [ "$asset_status" = "200" ]; then
  echo "OK: $ASSET_PATH returned $asset_status"
else
  echo "ERROR: $ASSET_PATH returned $asset_status - index.html points at a bundle that is not there." >&2
  exit 1
fi

# React Router routes resolve to no file on disk, so this is a direct test of
# the nginx try_files fallback rather than of the app.
echo "==> Verifying SPA deep-link fallback"
deep_status=$(curl -s -o /dev/null -w '%{http_code}' "$SITE_URL/__spa_fallback_probe")
if [ "$deep_status" = "200" ]; then
  echo "OK: unknown path fell back to index.html"
else
  echo "ERROR: unknown path returned $deep_status - try_files fallback is not active." >&2
  echo "This script installs nginx-voyago.conf, so the repo copy is the thing to check:" >&2
  echo "location / must be 'try_files \$uri \$uri/ /index.html'." >&2
  exit 1
fi

echo "==> Verifying /api/health"
for i in $(seq 1 10); do
  health=$(curl -s "$HEALTH_URL")
  if echo "$health" | grep -q '"db":true'; then
    echo "OK: backend healthy and DB reachable"
    exit 0
  fi
  sleep 3
done
echo "WARNING: $HEALTH_URL did not report a healthy DB after 30s" >&2
echo "$health"
exit 1
