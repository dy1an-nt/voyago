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
#   3. Validates the nginx config BEFORE touching the live server
#   4. Reloads nginx only if the config is valid
#   5. Verifies the frontend responds with 200 OK
#   6. Verifies GET /api/health reports the DB as reachable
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

echo "==> Pulling latest code"
git -C "$REPO_DIR" pull --ff-only

# This script just rewrote itself via the pull above. A bash process reads
# its script from disk as it goes, so continuing in this same process can
# execute a corrupted mix of the old and new file. Re-exec the freshly
# pulled copy in a new process before doing anything else.
if [ -z "${DEPLOY_REEXECED:-}" ]; then
  echo "==> Re-executing updated deploy script"
  exec env DEPLOY_REEXECED=1 bash "$APP_DIR/deploy/deploy.sh"
fi

echo "==> Logging in to GHCR"
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin

echo "==> Pulling latest images"
docker compose -f "$APP_DIR/docker-compose.yml" pull

echo "==> Starting containers"
docker compose -f "$APP_DIR/docker-compose.yml" up -d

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