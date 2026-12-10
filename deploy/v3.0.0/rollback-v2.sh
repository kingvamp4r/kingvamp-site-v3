#!/usr/bin/env bash
# Kingvamp.asia V3 rollback: restore the exact pre-V3 Nginx routing (V2) (OWNER-RUN with sudo).
# Usage: sudo bash rollback-v2.sh [BACKUP_DIR]
set -euo pipefail

NGINX_CONF="/etc/nginx/sites-available/kingvamp"
BACKUP_ROOT="/var/www/kingvamp-backups"
NGINX_BIN="/usr/sbin/nginx"

log() { printf '[rollback %s] %s\n' "$(date -u +%H:%M:%SZ)" "$*"; }
die() { printf '[rollback][FATAL] %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "must run as root (use: sudo bash $0)"

BACKUP_DIR="${1:-}"
if [ -z "$BACKUP_DIR" ]; then
  BACKUP_DIR="$(ls -1dt "$BACKUP_ROOT"/v3-pre-* 2>/dev/null | head -1 || true)"
fi
[ -n "$BACKUP_DIR" ] && [ -f "$BACKUP_DIR/nginx-kingvamp.conf" ] || die "no V3 backup found under $BACKUP_ROOT"

log "restoring config from $BACKUP_DIR/nginx-kingvamp.conf"
cp -p "$BACKUP_DIR/nginx-kingvamp.conf" "$NGINX_CONF"
"$NGINX_BIN" -t
/usr/bin/systemctl reload nginx
log "config restored and reloaded"

code="$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: kingvamp.asia' http://127.0.0.1/ || true)"
body="$(curl -s -H 'Host: kingvamp.asia' http://127.0.0.1/ | head -c 300 || true)"
if [ "$code" = "200" ] && printf '%s' "$body" | grep -q '<title>Kingvamp</title>'; then
  log "V2 homepage restored (HTTP $code). V3 current pointer left in place (unreferenced)."
else
  die "V2 homepage NOT verified (code=$code). Manual intervention required."
fi
