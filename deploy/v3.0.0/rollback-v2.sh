#!/usr/bin/env bash
# Kingvamp.asia V3 rollback: restore the exact pre-V3 Nginx routing (V2) (OWNER-RUN with sudo).
#
# Requires an explicit, independently anchored source of truth (no "latest" default):
#   --tx-record FILE                      root-owned transaction record written by apply-release.sh
#   OR  --backup-dir DIR --orig-config-sha256 <64hex>
#
# Verifies backup integrity against the anchor before mutation, restores config + pointer,
# reloads, and verifies V2 identity / legacy baseline / config / pointer state.
set -uo pipefail

log() { printf '[rollback %s] %s\n' "$(date -u +%H:%M:%SZ)" "$*"; }
die() { printf '[rollback][FAILED] %s\n' "$*" >&2; exit 1; }

TX_FILE=""; BACKUP_DIR=""; ORIG_CONFIG_SHA=""
ARC="$#"
while [ "$ARC" -gt 0 ]; do
  case "$1" in
    --tx-record) TX_FILE="${2:-}"; shift 2 ;;
    --backup-dir) BACKUP_DIR="${2:-}"; shift 2 ;;
    --orig-config-sha256) ORIG_CONFIG_SHA="${2:-}"; shift 2 ;;
    *) die "unknown argument: $1" ;;
  esac
  ARC=$((ARC - 2))
done

TEST_MODE="${KV_TEST_MODE:-0}"
if [ "$TEST_MODE" = 1 ]; then
  NGINX_CONF="${KV_NGINX_CONF:?}"; V3_PARENT="${KV_V3_PARENT:?}"
  NGINX_TEST_CMD="${KV_NGINX_TEST_CMD:?}"; NGINX_RELOAD_CMD="${KV_NGINX_RELOAD_CMD:?}"
  BASE_URL="${KV_BASE_URL:?}"; HOST="${KV_HOST:-kingvamp.asia}"; CURL_BIN="${KV_CURL:-/usr/bin/curl}"
else
  [ "$(id -u)" -eq 0 ] || die "must run as root (sudo bash $0 ...)"
  NGINX_CONF="/etc/nginx/sites-available/kingvamp"; V3_PARENT="/var/www/kingvamp-v3"
  NGINX_TEST_CMD=""; NGINX_RELOAD_CMD=""
  BASE_URL="http://127.0.0.1"; HOST="kingvamp.asia"; CURL_BIN="/usr/bin/curl"
fi
CURL_CONNECT_TIMEOUT=5; CURL_MAX_TIME=20
sha() { sha256sum "$1" | awk '{print $1}'; }
nginx_validate() { if [ "$TEST_MODE" = 1 ]; then "$NGINX_TEST_CMD"; else /usr/sbin/nginx -t; fi; }
nginx_reload()   { if [ "$TEST_MODE" = 1 ]; then "$NGINX_RELOAD_CMD"; else /usr/bin/systemctl reload nginx; fi; }
kv_get() { sed -n "s/^$1=//p" "$TX_FILE_ABS" 2>/dev/null | head -1; }
http_get() { local h="${3:-$HOST}"; "$CURL_BIN" -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$CURL_MAX_TIME" -o "$2" -w '%{http_code}' -H "Host: $h" "${BASE_URL}${1}"; }
wait_for_v2() { # bounded poll until V2 homepage identity is served after graceful reload
  local i out code rc
  for i in $(seq 1 40); do
    out="$(mktemp)"; code="$(http_get "/" "$out")"; rc=$?
    if [ $rc -eq 0 ] && [ "$code" = "200" ] && grep -q '<title>Kingvamp</title>' "$out"; then rm -f "$out"; return 0; fi
    rm -f "$out"; sleep 0.5
  done
  return 1
}
install_config_atomic() {
  local src="$1" tmp
  tmp="$(mktemp "$(dirname "$NGINX_CONF")/.kingvamp.rb.XXXXXX")" || return 1
  if ! cat "$src" > "$tmp"; then rm -f "$tmp"; return 1; fi
  if [ "$(id -u)" -eq 0 ]; then chown --reference="$NGINX_CONF" "$tmp" || { rm -f "$tmp"; return 1; }; fi
  chmod --reference="$NGINX_CONF" "$tmp" || { rm -f "$tmp"; return 1; }
  mv -Tf "$tmp" "$NGINX_CONF" || { rm -f "$tmp"; return 1; }
}

# ---- resolve anchors (data only, never `source`) ----
if [ -n "$TX_FILE" ]; then
  [ -f "$TX_FILE" ] || die "tx record not found: $TX_FILE"
  [ ! -L "$TX_FILE" ] || die "tx record is a symlink"
  if [ "$TEST_MODE" != 1 ]; then
    [ "$(stat -c '%u' "$TX_FILE")" = "0" ] || die "tx record must be root-owned"
    [ "$(stat -c '%a' "$TX_FILE")" = "600" ] || die "tx record must be mode 600"
  fi
  TX_FILE_ABS="$TX_FILE"
  BACKUP_DIR="$(kv_get backup_dir)"
  ORIG_CONFIG_SHA="$(kv_get orig_config_sha256)"
  ORIG_POINTER="$(kv_get orig_pointer)"
  [ -n "$BACKUP_DIR" ] && [ -n "$ORIG_CONFIG_SHA" ] || die "tx record missing backup_dir/orig_config_sha256"
elif [ -n "$BACKUP_DIR" ] && [ -n "$ORIG_CONFIG_SHA" ]; then
  ORIG_POINTER=""   # unknown without tx record; pointer restored only if recorded
else
  die "provide --tx-record FILE, or both --backup-dir DIR and --orig-config-sha256 HEX"
fi
printf '%s' "$ORIG_CONFIG_SHA" | grep -Eq '^[0-9a-f]{64}$' || die "invalid orig config sha anchor"

# ---- verify backup before mutation ----
[ -d "$BACKUP_DIR" ] || die "backup dir not found: $BACKUP_DIR"
[ ! -L "$BACKUP_DIR" ] || die "backup dir is a symlink"
BK_CONF="$BACKUP_DIR/nginx-kingvamp.conf"
[ -f "$BK_CONF" ] && [ ! -L "$BK_CONF" ] || die "backup config missing/not regular: $BK_CONF"
[ "$(sha "$BK_CONF")" = "$ORIG_CONFIG_SHA" ] || die "backup config sha != independent anchor (refusing)"
[ -f "$BACKUP_DIR/index.html" ] || die "backup legacy index missing"
log "backup verified against anchor: $ORIG_CONFIG_SHA"
record_dir="$BACKUP_DIR"

# ---- restore config atomically ----
install_config_atomic "$BK_CONF" || die "failed to install backup config"
[ "$(sha "$NGINX_CONF")" = "$ORIG_CONFIG_SHA" ] || die "restored config sha != anchor"
log "original config restored on disk"

# ---- restore pointer if recorded ----
if [ -n "${ORIG_POINTER:-}" ]; then
  if [ "$ORIG_POINTER" = "absent" ]; then
    rm -f "$V3_PARENT/current" || die "failed to remove V3 pointer"
    [ ! -e "$V3_PARENT/current" ] || die "V3 pointer still present"
  else
    ln -s "$ORIG_POINTER" "$V3_PARENT/.current.rb.$$" && mv -Tf "$V3_PARENT/.current.rb.$$" "$V3_PARENT/current" \
      || { rm -f "$V3_PARENT/.current.rb.$$"; die "failed to restore pointer"; }
    [ "$(readlink "$V3_PARENT/current")" = "$ORIG_POINTER" ] || die "pointer state mismatch after restore"
  fi
  log "pointer restored (orig=$ORIG_POINTER)"
fi

# ---- validate + reload ----
nginx_validate || die "restored config fails nginx -t"
nginx_reload || die "reload failed after restore"
log "reloaded original config"
wait_for_v2 || die "V2 readiness timeout after restore reload"
log "V2 readiness confirmed"

# ---- verify V2 identity + legacy baseline ----
out="$(mktemp)"; code="$(http_get "/" "$out")"; rc=$?
if [ $rc -ne 0 ]; then rm -f "$out"; die "V2 verify transport error (curl rc=$rc)"; fi
if [ "$code" != "200" ] || ! grep -q '<title>Kingvamp</title>' "$out"; then
  rm -f "$out"; die "V2 homepage NOT verified (HTTP $code)"
fi
rm -f "$out"
log "V2 homepage verified (HTTP 200)"

if [ -f "$record_dir/baseline-legacy.txt" ]; then
  tmp="$(mktemp)"
  for p in "/math/" "/mathnotes/" "/mathnotes/catalog.js" "/tarot/" "/content/" "/api/" \
           "/test/typeofpsnlty/" "/ics_admin/" "/mailtrack/" "/monitor/" "/nonexistent-check/"; do
    c="$(http_get "$p" /dev/null)"; r=$?; [ $r -ne 0 ] && c="TRANSPORT"
    printf 'kingvamp.asia %s %s\n' "$p" "$c" >> "$tmp"
  done
  c="$(http_get "/" /dev/null "ent.kingvamp.asia")"; r=$?; [ $r -ne 0 ] && c="TRANSPORT"
  printf 'ent.kingvamp.asia / %s\n' "$c" >> "$tmp"
  if ! diff -q "$record_dir/baseline-legacy.txt" "$tmp" >/dev/null; then
    rm -f "$tmp"; die "legacy boundaries differ from recorded baseline"
  fi
  rm -f "$tmp"; log "legacy boundaries match baseline"
fi

cat <<SUMMARY

=============== ROLLBACK SUMMARY ===============
result           : ROLLBACK VERIFIED — V2 RESTORED
config_sha256    : $(sha "$NGINX_CONF")
pointer          : $(readlink "$V3_PARENT/current" 2>/dev/null || echo absent)
backup_dir       : $BACKUP_DIR
==============================================
SUMMARY
exit 0