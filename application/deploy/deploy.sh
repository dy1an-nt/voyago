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
#   4. Validates the nginx config BEFORE touching the live server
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
SITE_URL="http://3.141.244.65"
HEALTH_URL="$SITE_URL/api/health"
# A backend image pull needs the new layers unpacked while the old image is
# still resident - on this instance's small root volume that's come within a
# few MB of failing mid-pull, which leaves a half-written containerd ingest
# behind. Fail clearly before that happens instead.
MIN_FREE_KB=512000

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

echo "==> Checking free disk space"
FREE_KB=$(df --output=avail -k / | tail -1 | tr -d ' ')
if [ "$FREE_KB" -lt "$MIN_FREE_KB" ]; then
  echo "ERROR: only ${FREE_KB}KB free on / (need at least ${MIN_FREE_KB}KB) - aborting before the image pull." >&2
  echo "Clean up on the server: docker image prune -af, apt-get clean, journalctl --vacuum-size=20M, or resize the EBS volume." >&2
  exit 1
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
    BACKUP_FILE="$BACKUP_DIR/$(date +%Y%m%d-%H%M%S).sql"
    DB_PW="$(grep -m1 '^MYSQL_ROOT_PASSWORD=' "$APP_DIR/backend/.env" | cut -d= -f2-)"
    DB_NAME="$(grep -m1 '^DB_NAME=' "$APP_DIR/backend/.env" | cut -d= -f2-)"
    docker compose -f "$APP_DIR/docker-compose.yml" exec -T mysql \
      mysqldump --default-character-set=utf8mb4 -u root -p"$DB_PW" "$DB_NAME" > "$BACKUP_FILE"
    echo "Backup saved to $BACKUP_FILE"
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

echo "==> Cleaning up old images"
docker image prune -f

echo "==> Validating nginx config"
sudo nginx -t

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
