#!/usr/bin/env bash
#
# Deploy the VoyaGo frontend on the EC2 server.
# Run this ON the server (ssh in first), from anywhere:
#   bash /var/www/voyago/application/deploy/deploy.sh
#
# What it does:
#   1. Pulls the latest code
#   2. Validates the nginx config BEFORE touching the live server
#   3. Reloads nginx only if the config is valid
#   4. Verifies the site responds with 200 OK
#
# If any step fails, the script stops (set -e) so a broken deploy
# never silently goes live.

set -euo pipefail

REPO_DIR="/var/www/voyago"
SITE_URL="http://3.141.244.65"

echo "==> Pulling latest code"
git -C "$REPO_DIR" pull --ff-only

echo "==> Validating nginx config"
sudo nginx -t

echo "==> Reloading nginx"
sudo systemctl reload nginx

echo "==> Verifying site responds"
status=$(curl -s -o /dev/null -w '%{http_code}' "$SITE_URL")
if [ "$status" = "200" ]; then
  echo "OK: $SITE_URL returned $status"
else
  echo "WARNING: $SITE_URL returned $status (expected 200)" >&2
  exit 1
fi
