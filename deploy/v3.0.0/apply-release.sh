#!/usr/bin/env bash
# Kingvamp.asia V3.0.0 first-release apply (OWNER-RUN with sudo).
#
# Scope (per DEC-017): backup -> immutable release staging -> atomic pointer ->
# minimal Nginx routing -> nginx -t -> graceful reload -> smoke -> auto-rollback.
# No DNS / Cloudflare / TLS / auth / legacy-app / sudoers changes.
#
# Run from the directory that contains this script plus:
#   kingvamp-site-v3.0.0.tar.gz  v3.0.0-manifest.json
#   nginx-kingvamp.candidate     RELEASE.env
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RELEASE_ID="v3.0.0"
ARTIFACT="${DEPLOY_DIR}/kingvamp-site-v3.0.0.tar.gz"
MANIFEST="${DEPLOY_DIR}/v3.0.0-manifest.json"
CANDIDATE="${DEPLOY_DIR}/nginx-kingvamp.candidate"
ENVFILE="${DEPLOY_DIR}/RELEASE.env"

V3_PARENT="/var/www/kingvamp-v3"
RELEASES="${V3_PARENT}/releases"
RELEASE_DIR="${RELEASES}/${RELEASE_ID}"
CURRENT="${V3_PARENT}/current"
NGINX_CONF="/etc/nginx/sites-available/kingvamp"
LEGACY_ROOT="/var/www/kingvamp"
LEGACY_INDEX="${LEGACY_ROOT}/index.html"
BACKUP_ROOT="/var/www/kingvamp-backups"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="${BACKUP_ROOT}/v3-pre-${STAMP}"
NGINX_BIN="/usr/sbin/nginx"

log() { printf '[apply %s] %s\n' "$(date -u +%H:%M:%SZ)" "$*"; }
die() { printf '[apply][FATAL] %s\n' "$*" >&2; exit 1; }
nginx_test()   { "$NGINX_BIN" -t; }
nginx_reload() { /usr/bin/systemctl reload nginx; }

[ "$(id -u)" -eq 0 ] || die "must run as root (use: sudo bash $0)"
for f in "$ARTIFACT" "$MANIFEST" "$CANDIDATE" "$ENVFILE"; do [ -f "$f" ] || die "missing required file: $f"; done

# shellcheck disable=SC1090
source "$ENVFILE"
: "${EXPECTED_ARTIFACT_SHA256:?}" "${EXPECTED_FILE_COUNT:?}" "${EXPECTED_TOTAL_BYTES:?}" "${SOURCE_COMMIT:?}"

# ---------- Preflight ----------
log "preflight: disk headroom"
avail_kb="$(df -Pk / | awk 'NR==2{print $4}')"
need_kb=$(( (EXPECTED_TOTAL_BYTES / 1024) * 3 + 20480 ))
[ "$avail_kb" -ge "$need_kb" ] || die "insufficient disk: ${avail_kb}KiB < ${need_kb}KiB"

log "preflight: artifact sha256"
actual_sha="$(sha256sum "$ARTIFACT" | awk '{print $1}')"
[ "$actual_sha" = "$EXPECTED_ARTIFACT_SHA256" ] || die "artifact sha mismatch: $actual_sha != $EXPECTED_ARTIFACT_SHA256"

log "preflight: manifest metadata"
python3 - "$MANIFEST" "$EXPECTED_FILE_COUNT" "$EXPECTED_TOTAL_BYTES" "$SOURCE_COMMIT" <<'PY'
import json,sys
m=json.load(open(sys.argv[1]))
exp_files=int(sys.argv[2]); exp_bytes=int(sys.argv[3]); exp_commit=sys.argv[4]
assert m['fileCount']==exp_files, f"fileCount {m['fileCount']} != {exp_files}"
assert m['totalBytes']==exp_bytes, f"totalBytes {m['totalBytes']} != {exp_bytes}"
assert m['sourceRevision']['commit']==exp_commit, f"commit {m['sourceRevision']['commit']} != {exp_commit}"
assert m['sourceRevision']['dirty'] is False, "manifest source not clean"
print("manifest OK")
PY

[ -e "$RELEASE_DIR" ] && die "release dir already exists (refuse to overwrite): $RELEASE_DIR"
[ -f "$LEGACY_INDEX" ] || die "legacy index missing: $LEGACY_INDEX"

# ---------- Backup (protected, outside every served root) ----------
umask 077
mkdir -p "$BACKUP_ROOT"
install -d -m 700 "$BACKUP_DIR"
cp -p "$NGINX_CONF" "$BACKUP_DIR/nginx-kingvamp.conf"
cp -p "$LEGACY_INDEX" "$BACKUP_DIR/index.html"
{
  echo "captured_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "nginx_conf_sha256=$(sha256sum "$NGINX_CONF" | awk '{print $1}')"
  echo "legacy_index_sha256=$(sha256sum "$LEGACY_INDEX" | awk '{print $1}')"
  echo "--- stat ---"
  stat -c '%A %U:%G %s %n' "$BACKUP_DIR/nginx-kingvamp.conf" "$BACKUP_DIR/index.html"
} > "$BACKUP_DIR/RECORD.txt"
( cd "$BACKUP_DIR" && sha256sum nginx-kingvamp.conf index.html >> RECORD.txt && sha256sum -c <(grep -E '  (nginx-kingvamp.conf|index.html)$' RECORD.txt) >/dev/null )
log "backup created: $BACKUP_DIR"
umask 022

restore_config() {
  log "restoring original Nginx config"
  cp -p "$BACKUP_DIR/nginx-kingvamp.conf" "$NGINX_CONF"
  nginx_test
  nginx_reload
  log "restored config passed nginx -t and reload"
}

rollback_v2() {
  log "ROLLBACK -> V2 routing"
  restore_config || die "rollback restore failed (nginx -t/reload)"
  local code body
  code="$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: kingvamp.asia' http://127.0.0.1/ || true)"
  body="$(curl -s -H 'Host: kingvamp.asia' http://127.0.0.1/ | head -c 300 || true)"
  if [ "$code" = "200" ] && printf '%s' "$body" | grep -q '<title>Kingvamp</title>'; then
    log "V2 homepage restored (HTTP $code)"
  else
    die "V2 restoration NOT verified (code=$code). Manual intervention required."
  fi
}

# ---------- Stage immutable release ----------
log "staging $RELEASE_DIR"
install -d -m 755 "$V3_PARENT"
install -d -m 755 "$RELEASES"
mkdir -m 755 "$RELEASE_DIR"
tar -xzf "$ARTIFACT" -C "$RELEASE_DIR" --no-same-owner --no-same-permissions
[ -z "$(find "$RELEASE_DIR" -type l -print -quit)" ] || die "artifact contains symlink(s); refusing"

log "verifying every extracted file against manifest"
python3 - "$MANIFEST" "$RELEASE_DIR" <<'PY'
import json,sys,os,hashlib
m=json.load(open(sys.argv[1])); root=sys.argv[2]
expected={f['path']:f for f in m['files']}
actual={}
for dp,_,fs in os.walk(root):
    for fn in fs:
        full=os.path.join(dp,fn); rel=os.path.relpath(full,root)
        with open(full,'rb') as fh: data=fh.read()
        actual[rel]=hashlib.sha256(data).hexdigest()
if len(actual)!=m['fileCount']: sys.exit(f"file count {len(actual)} != {m['fileCount']}")
extra=set(actual)-set(expected); missing=set(expected)-set(actual)
if extra: sys.exit(f"unexpected files: {sorted(extra)[:5]}")
if missing: sys.exit(f"missing files: {sorted(missing)[:5]}")
bad=[p for p in expected if actual[p]!=expected[p]['sha256']]
if bad: sys.exit(f"sha mismatch: {bad[:5]}")
print(f"verified {len(actual)} files, {sum(os.path.getsize(os.path.join(root,p)) for p in actual)} bytes")
PY

chown -R kv:kv "$RELEASE_DIR"
find "$RELEASE_DIR" -type d -exec chmod 755 {} +
find "$RELEASE_DIR" -type f -exec chmod 644 {} +
log "release staged and permissions set (kv:kv, dirs 755, files 644)"

# ---------- Atomic current pointer ----------
ln -s "releases/${RELEASE_ID}" "${V3_PARENT}/.current.tmp.$$"
mv -Tf "${V3_PARENT}/.current.tmp.$$" "$CURRENT"
log "current pointer -> $(readlink "$CURRENT")"

# ---------- Install routing config ----------
log "installing candidate Nginx config"
cat "$CANDIDATE" > "$NGINX_CONF"

log "validating config (nginx -t)"
if ! nginx_test; then
  restore_config || true
  die "candidate config failed nginx -t; original config restored, NOT reloaded"
fi

CUTOVER_UTC="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
CUTOVER_CST="$(TZ=Asia/Shanghai date +%Y-%m-%dT%H:%M:%S%:z)"
log "cutover timestamp UTC=$CUTOVER_UTC CST=$CUTOVER_CST"

log "graceful reload"
nginx_reload || { rollback_v2; die "reload failed; rolled back to V2"; }

# ---------- Smoke acceptance (read-only GET/HEAD) ----------
smoke_fail=0
code_of() { curl -s -o /dev/null -w '%{http_code}' -H 'Host: kingvamp.asia' "http://127.0.0.1$1"; }
expect() { local p="$1" want="$2"; local got; got="$(code_of "$p")"; if [ "$got" != "$want" ]; then echo "SMOKE FAIL $p want $want got $got"; smoke_fail=1; fi; }

sleep 1
expect "/" 200
expect "/index.html" 301
expect "/notes/" 200
expect "/projects/" 200
expect "/projects/kingvamp-site-v3/" 200
expect "/lab/" 200
expect "/about/" 200
expect "/infrastructure/" 200
expect "/changelog/" 200
expect "/favicon.svg" 200
expect "/nonexistent-check/" 404

# V3 content markers
curl -s -H 'Host: kingvamp.asia' http://127.0.0.1/ | grep -q '个人数字档案馆' || { echo "SMOKE FAIL homepage marker"; smoke_fail=1; }
curl -s -H 'Host: kingvamp.asia' http://127.0.0.1/projects/kingvamp-site-v3/ | grep -q '2026-12-10' || { echo "SMOKE FAIL P-0001 date"; smoke_fail=1; }
# V3-scoped 404 body (proves V3 error handling active on V3 routes, not legacy)
curl -s -H 'Host: kingvamp.asia' http://127.0.0.1/notes/does-not-exist/ | grep -q 'HTTP 404 · NOT FOUND' || { echo "SMOKE FAIL V3 404 body"; smoke_fail=1; }

# Every generated asset must load (css + fonts, not just css)
for asset in $(cd "$RELEASE_DIR" && find _astro -type f); do
  got="$(code_of "/$asset")"; [ "$got" = "200" ] || { echo "SMOKE FAIL asset /$asset got $got"; smoke_fail=1; }
done

# Legacy / preserved boundaries unchanged
while read -r lpath lwant; do expect "$lpath" "$lwant"; done <<'LEGACY'
/math/ 200
/tarot/ 200
/test/typeofpsnlty/ 200
/content/ 403
/api/ 404
/mathnotes/ 403
/ics_admin/ 200
/mailtrack/ 200
/monitor/ 200
LEGACY

if [ "$smoke_fail" -ne 0 ]; then
  rollback_v2
  die "production smoke FAILED; V2 routing restored"
fi

log "smoke PASSED"
cat <<SUMMARY

================ V3.0.0 APPLY SUMMARY ================
result                 : V3 LIVE
source_commit          : $SOURCE_COMMIT
artifact_sha256        : $EXPECTED_ARTIFACT_SHA256
release_dir            : $RELEASE_DIR
current_pointer        : $(readlink "$CURRENT")
backup_dir             : $BACKUP_DIR
cutover_utc            : $CUTOVER_UTC
cutover_cst(UTC+08:00) : $CUTOVER_CST
nginx_config_sha256    : $(sha256sum "$NGINX_CONF" | awk '{print $1}')
=====================================================
SUMMARY
