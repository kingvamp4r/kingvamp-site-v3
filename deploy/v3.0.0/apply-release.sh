#!/usr/bin/env bash
# Kingvamp.asia V3.0.0 first-release apply (OWNER-RUN with sudo).
#
# Transaction: verify owner-supplied trust anchors -> root-owned staging snapshot ->
# backup -> immutable release -> atomic pointer -> atomic config install -> nginx -t ->
# graceful reload -> local+external acceptance -> bounded second pass -> V3 LIVE.
# Any failure after mutation triggers explicit rollback; failures never print success.
#
# Required (owner-typed, independently verified SHA-256 anchors):
#   --script-sha256      <64hex>  SHA-256 of this apply-release.sh
#   --artifact-sha256    <64hex>  SHA-256 of kingvamp-site-v3.0.0.tar.gz
#   --manifest-sha256    <64hex>  SHA-256 of v3.0.0-manifest.json
#   --candidate-sha256   <64hex>  SHA-256 of nginx-kingvamp.candidate
#   --publication-date   YYYY-MM-DD (expected P-0001 first-public date)
# Optional:
#   --bundle-dir         DIR      bundle location (default: this script's directory)
#   --second-pass-delay  SECONDS  bounded second acceptance delay (default 300)
#
# TEST-ONLY (ignored unless KV_TEST_MODE=1): see deploy/v3.0.0/rehearse-transaction.sh
set -uo pipefail

log() { printf '[apply %s] %s\n' "$(date -u +%H:%M:%SZ)" "$*"; }
die_pre() { printf '[apply][FAILED] %s\n' "$*" >&2; exit 1; }

# ---------------- arguments ----------------
SCRIPT_SHA=""; ARTIFACT_SHA=""; MANIFEST_SHA=""; CANDIDATE_SHA=""; PUB_DATE=""
BUNDLE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SECOND_PASS_DELAY="300"
ARC="$#"
while [ "$ARC" -gt 0 ]; do
  case "$1" in
    --script-sha256) SCRIPT_SHA="${2:-}"; shift 2 ;;
    --artifact-sha256) ARTIFACT_SHA="${2:-}"; shift 2 ;;
    --manifest-sha256) MANIFEST_SHA="${2:-}"; shift 2 ;;
    --candidate-sha256) CANDIDATE_SHA="${2:-}"; shift 2 ;;
    --publication-date) PUB_DATE="${2:-}"; shift 2 ;;
    --bundle-dir) BUNDLE_DIR="${2:-}"; shift 2 ;;
    --second-pass-delay) SECOND_PASS_DELAY="${2:-}"; shift 2 ;;
    *) die_pre "unknown argument: $1" ;;
  esac
  ARC=$((ARC - 2))
done
for pair in "script:$SCRIPT_SHA" "artifact:$ARTIFACT_SHA" "manifest:$MANIFEST_SHA" "candidate:$CANDIDATE_SHA"; do
  try=$(printf '%s' "$pair" | cut -d: -f2-)
  printf '%s' "$try" | grep -Eq '^[0-9a-f]{64}$' || die_pre "missing/invalid owner anchor for ${pair%%:*}: '$try'"
done
printf '%s' "$PUB_DATE" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' || die_pre "missing/invalid --publication-date (need YYYY-MM-DD)"
printf '%s' "$SECOND_PASS_DELAY" | grep -Eq '^[0-9]+$' || die_pre "invalid --second-pass-delay"

# ---------------- test seam ----------------
TEST_MODE="${KV_TEST_MODE:-0}"
if [ "$TEST_MODE" = 1 ]; then
  [ -n "${KV_TEST_ROOT:-}" ] || die_pre "KV_TEST_MODE=1 requires KV_TEST_ROOT"
  V3_PARENT="${KV_V3_PARENT:?}"; LEGACY_ROOT="${KV_LEGACY_ROOT:?}"
  BACKUP_ROOT="${KV_BACKUP_ROOT:?}"; TX_ROOT="${KV_TX_ROOT:?}"
  NGINX_CONF="${KV_NGINX_CONF:?}"
  NGINX_TEST_CMD="${KV_NGINX_TEST_CMD:?}"; NGINX_RELOAD_CMD="${KV_NGINX_RELOAD_CMD:?}"
  STAGE_BASE="${KV_TEST_ROOT}/stage"; TS_ROOT="${KV_TEST_ROOT}"
  BASE_URL="${KV_BASE_URL:?}"; ORIGIN_URL="${KV_V2_BASE_URL:-$BASE_URL}"
  HOST="${KV_HOST:-kingvamp.asia}"; CURL_BIN="${KV_CURL:-/usr/bin/curl}"
  SKIP_EXTERNAL=1
else
  [ "$(id -u)" -eq 0 ] || die_pre "must run as root (sudo bash $0 ...)"
  V3_PARENT="/var/www/kingvamp-v3"; LEGACY_ROOT="/var/www/kingvamp"
  BACKUP_ROOT="/var/www/kingvamp-backups"; TX_ROOT="/var/lib/kingvamp-deploy"
  NGINX_CONF="/etc/nginx/sites-available/kingvamp"
  NGINX_TEST_CMD=""; NGINX_RELOAD_CMD=""
  STAGE_BASE="/var/lib/kingvamp-deploy"; TS_ROOT="/var/lib/kingvamp-deploy"
  BASE_URL="http://127.0.0.1"; ORIGIN_URL="http://127.0.0.1"
  HOST="kingvamp.asia"; CURL_BIN="/usr/bin/curl"
  SKIP_EXTERNAL=0
fi
EXTERNAL_URL="https://kingvamp.asia"
CURL_CONNECT_TIMEOUT=5
CURL_MAX_TIME=20

# ---------------- transaction state ----------------
TS="$(date -u +%Y%m%dT%H%M%SZ)"
MUTATED=0; ACCEPTED=0; CONFIG_MODIFIED=0; RELOADED=0; POINTER_CHANGED=0
ROLLBACK_DONE=0; ROLLBACK_FAILED=0; ROLLBACK_RUNNING=0
BACKUP_DIR=""; TX_DIR=""; TX_RECORD=""; RELEASE_DIR=""; STAGE_RELEASE=""
ORIG_POINTER="unrecorded"; ORIG_CONFIG_SHA=""; NEW_POINTER_TARGET="releases/v3.0.0"
record() { [ -n "$TX_RECORD" ] && printf '%s=%s\n' "$1" "$2" >> "$TX_RECORD" 2>/dev/null || true; }

nginx_validate() {
  if [ "$TEST_MODE" = 1 ]; then "$NGINX_TEST_CMD"; else /usr/sbin/nginx -t; fi
}
nginx_reload() {
  if [ "$TEST_MODE" = 1 ]; then "$NGINX_RELOAD_CMD"; else /usr/bin/systemctl reload nginx; fi
}
sha() { sha256sum "$1" | awk '{print $1}'; }

do_rollback() {
  [ "$ROLLBACK_RUNNING" = 1 ] && { log "rollback already running"; return 1; }
  [ "$ROLLBACK_DONE" = 1 ] && return 0
  [ "$ROLLBACK_FAILED" = 1 ] && return 1
  ROLLBACK_RUNNING=1
  record "state" "rollback_attempted"
  log "ROLLBACK -> restoring pre-V3 state"
  local ok=1 code body out

  # 1) restore current pointer to its recorded original state
  if [ "$POINTER_CHANGED" = 1 ]; then
    if [ "$ORIG_POINTER" = "absent" ]; then
      if rm -f "$V3_PARENT/current"; then log "pointer removed (was absent)"; else log "FAILED: remove pointer"; ok=0; fi
    else
      local tmp="$V3_PARENT/.current.rb.$$"
      if ln -s "$ORIG_POINTER" "$tmp" && mv -Tf "$tmp" "$V3_PARENT/current"; then
        log "pointer restored -> $ORIG_POINTER"
      else
        log "FAILED: restore pointer -> $ORIG_POINTER"; rm -f "$tmp"; ok=0
      fi
    fi
    POINTER_CHANGED=0
  fi

  # 2) restore original config, validate, reload
  if [ "$CONFIG_MODIFIED" = 1 ]; then
    if [ "${KV_TEST_INJECT_RESTORE_FAIL:-0}" = 1 ]; then
      log "FAILED: injected restore failure"; ok=0
    elif [ -n "$BACKUP_DIR" ] && [ -f "$BACKUP_DIR/nginx-kingvamp.conf" ] && install_config_atomic "$BACKUP_DIR/nginx-kingvamp.conf"; then
      if [ "$(sha "$NGINX_CONF")" != "$ORIG_CONFIG_SHA" ]; then log "FAILED: restored config sha mismatch"; ok=0; fi
      if nginx_validate >/dev/null 2>&1; then log "restored config passes nginx -t"; else log "FAILED: restored config fails nginx -t"; ok=0; fi
      local did_reload=0
      if [ "$ok" = 1 ]; then
        if nginx_reload; then log "reloaded original config"; did_reload=1; else log "FAILED: reload original config"; ok=0; fi
      fi
      if [ "$did_reload" = 1 ]; then
        if wait_for_v2; then log "V2 readiness confirmed after restore reload"; else log "FAILED: V2 readiness timeout after restore"; ok=0; fi
      fi
    else
      log "FAILED: cannot restore original config"; ok=0
    fi
    CONFIG_MODIFIED=0
  fi

  # 3) verify V2 identity against origin
  out="$(mktemp)"
  code="$(http_get_url "$ORIGIN_URL" "/" "$out")"; local rc=$?
  if [ $rc -ne 0 ]; then log "FAILED: V2 verify transport error (curl rc=$rc)"; ok=0
  elif [ "$code" != "200" ]; then log "FAILED: V2 verify HTTP $code"; ok=0
  elif ! grep -q '<title>Kingvamp</title>' "$out"; then log "FAILED: V2 homepage marker missing"; ok=0
  else log "V2 homepage verified (HTTP 200)"; fi
  rm -f "$out"

  # 4) legacy baseline comparison (if recorded)
  if [ -f "$TX_DIR/baseline-legacy.txt" ] && [ "$ok" = 1 ]; then
    if capture_legacy "$ORIGIN_URL" > "$TX_DIR/rollback-legacy.txt" 2>/dev/null \
       && diff -q "$TX_DIR/baseline-legacy.txt" "$TX_DIR/rollback-legacy.txt" >/dev/null; then
      log "legacy boundaries match pre-cutover baseline"
    else
      log "FAILED: legacy boundaries differ from baseline"; ok=0
    fi
  fi

  ROLLBACK_RUNNING=0
  if [ "$ok" = 1 ]; then
    ROLLBACK_DONE=1; record "state" "rollback_verified"
    log "ROLLBACK VERIFIED — V2 RESTORED"
    return 0
  fi
  ROLLBACK_FAILED=1; record "state" "rollback_failed"
  log "ROLLBACK FAILED — PRODUCTION STATE UNVERIFIED — OWNER ATTENTION REQUIRED"
  return 1
}

on_exit() {
  local rc=$?
  trap - EXIT INT TERM HUP
  if [ "$MUTATED" = 1 ] && [ "$ACCEPTED" != 1 ] && [ "$ROLLBACK_DONE" != 1 ] \
     && [ "$ROLLBACK_FAILED" != 1 ] && [ "$ROLLBACK_RUNNING" != 1 ]; then
    do_rollback || rc=1
  fi
  record "state" "exit rc=$rc"
  exit $rc
}
trap on_exit EXIT
trap 'record "state" "signal INT"; exit 130' INT
trap 'record "state" "signal TERM"; exit 143' TERM
trap 'record "state" "signal HUP"; exit 129' HUP

fail_after_mutation() {
  log "FAILURE: $*"
  if [ "$MUTATED" = 1 ]; then do_rollback || true; fi
  exit 1
}

# ---------------- HTTP helpers (no curl|grep under pipefail) ----------------
http_get_url() { # base path outfile [host] -> echoes HTTP code, returns curl rc
  local base="$1" p="$2" out="$3" h="${4:-$HOST}"
  "$CURL_BIN" -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$CURL_MAX_TIME" \
    -o "$out" -w '%{http_code}' -H "Host: $h" "${base}${p}"
}
http_headers() { # base path hdrfile -> echoes code
  local base="$1" p="$2" hdr="$3"
  "$CURL_BIN" -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$CURL_MAX_TIME" \
    -D "$hdr" -o /dev/null -w '%{http_code}' -H "Host: $HOST" "${base}${p}"
}
http_external() { # url outfile -> echoes code
  local url="$1" out="$2"
  "$CURL_BIN" -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$CURL_MAX_TIME" -o "$out" -w '%{http_code}' "$url"
}

wait_for_v2() { # bounded poll of origin until V2 homepage identity is served
  local i out code rc
  for i in $(seq 1 40); do
    out="$(mktemp)"
    code="$(http_get_url "$ORIGIN_URL" "/" "$out")"; rc=$?
    if [ $rc -eq 0 ] && [ "$code" = "200" ] && grep -q '<title>Kingvamp</title>' "$out"; then rm -f "$out"; return 0; fi
    rm -f "$out"; sleep 0.5
  done
  return 1
}

LEGACY_KS=( "/math/" "/mathnotes/" "/mathnotes/catalog.js" "/tarot/" "/content/" "/api/" \
            "/test/typeofpsnlty/" "/ics_admin/" "/mailtrack/" "/monitor/" "/nonexistent-check/" )
capture_legacy() { # base -> prints "host path code" lines
  local base="$1" p code rc
  for p in "${LEGACY_KS[@]}"; do
    code="$(http_get_url "$base" "$p" /dev/null)"; rc=$?
    [ $rc -ne 0 ] && code="TRANSPORT"
    printf 'kingvamp.asia %s %s\n' "$p" "$code"
  done
  code="$(http_get_url "$base" "/" /dev/null "ent.kingvamp.asia")"; rc=$?
  [ $rc -ne 0 ] && code="TRANSPORT"
  printf 'ent.kingvamp.asia / %s\n' "$code"
}

# ---------------- config install helpers ----------------
install_config_atomic() { # src
  local src="$1" tmp
  tmp="$(mktemp "$(dirname "$NGINX_CONF")/.kingvamp.new.XXXXXX")" || return 1
  if ! cat "$src" > "$tmp"; then rm -f "$tmp"; return 1; fi
  if [ "$(id -u)" -eq 0 ]; then
    chown --reference="$NGINX_CONF" "$tmp" || { rm -f "$tmp"; return 1; }
  fi
  chmod --reference="$NGINX_CONF" "$tmp" || { rm -f "$tmp"; return 1; }
  mv -Tf "$tmp" "$NGINX_CONF" || { rm -f "$tmp"; return 1; }
}

# =====================================================================
# Preflight (no production mutation yet)
# =====================================================================
for f in "$BUNDLE_DIR/kingvamp-site-v3.0.0.tar.gz" "$BUNDLE_DIR/v3.0.0-manifest.json" \
         "$BUNDLE_DIR/nginx-kingvamp.candidate" "${BASH_SOURCE[0]}"; do
  [ -f "$f" ] || die_pre "missing input: $f"
  [ ! -L "$f" ] || die_pre "symlink input rejected: $f"
done
[ "$(sha "${BASH_SOURCE[0]}")" = "$SCRIPT_SHA" ] || die_pre "apply script sha256 mismatch"
[ "$(sha "$BUNDLE_DIR/kingvamp-site-v3.0.0.tar.gz")" = "$ARTIFACT_SHA" ] || die_pre "artifact sha256 mismatch"
[ "$(sha "$BUNDLE_DIR/v3.0.0-manifest.json")" = "$MANIFEST_SHA" ] || die_pre "manifest sha256 mismatch"
[ "$(sha "$BUNDLE_DIR/nginx-kingvamp.candidate")" = "$CANDIDATE_SHA" ] || die_pre "candidate sha256 mismatch"

# root-owned protected staging snapshot (all privileged work reads from here)
[ -d "$STAGE_BASE" ] || mkdir -m 700 "$STAGE_BASE" || die_pre "cannot create staging base"
[ ! -L "$STAGE_BASE" ] || die_pre "staging base is a symlink"
STAGING="$(mktemp -d "$STAGE_BASE/staging-$TS.XXXXXX")" || die_pre "cannot create staging dir"
chmod 700 "$STAGING"
for n in kingvamp-site-v3.0.0.tar.gz v3.0.0-manifest.json nginx-kingvamp.candidate; do
  cp --no-dereference --preserve=mode "$BUNDLE_DIR/$n" "$STAGING/$n" || die_pre "staging copy failed: $n"
  [ -f "$STAGING/$n" ] && [ ! -L "$STAGING/$n" ] || die_pre "staged input not a regular file: $n"
  [ "$(id -u)" -eq 0 ] && chown 0:0 "$STAGING/$n"
done
ST_ART="$STAGING/kingvamp-site-v3.0.0.tar.gz"
ST_MAN="$STAGING/v3.0.0-manifest.json"
ST_CAND="$STAGING/nginx-kingvamp.candidate"
[ "$(sha "$ST_ART")" = "$ARTIFACT_SHA" ] || die_pre "staged artifact sha mismatch"
[ "$(sha "$ST_MAN")" = "$MANIFEST_SHA" ] || die_pre "staged manifest sha mismatch"
[ "$(sha "$ST_CAND")" = "$CANDIDATE_SHA" ] || die_pre "staged candidate sha mismatch"

# manifest: strict data validation + derive metadata
META="$(python3 - "$ST_MAN" "$STAGING" <<'PY'
import json,sys,re,os
p,out=sys.argv[1],sys.argv[2]
m=json.load(open(p))
for k in ('fileCount','totalBytes','files','sourceRevision'):
    if k not in m: sys.exit(f"manifest missing {k}")
files=m['files']
if not isinstance(files,list): sys.exit("files not list")
seen=set(); tot=0; html=[]; asset=[]; astro=[]
safe=re.compile(r'^[A-Za-z0-9._/-]+$')
for f in files:
    path=f['path']; sh=f['sha256']; by=f['bytes']
    if path in seen: sys.exit(f"duplicate path {path}")
    seen.add(path)
    if path.startswith('/') or '..' in path.split('/') or not safe.match(path): sys.exit(f"unsafe path {path}")
    if not re.fullmatch(r'[0-9a-f]{64}',sh): sys.exit(f"bad sha {path}")
    if not isinstance(by,int) or by<0: sys.exit(f"bad bytes {path}")
    tot+=by
    if path.endswith('.html'): html.append((path,sh))
    else:
        asset.append((path,sh))
        if path.startswith('_astro/'): astro.append((path,sh))
if m['fileCount']!=len(files): sys.exit("fileCount mismatch")
if m['totalBytes']!=tot: sys.exit("totalBytes mismatch")
with open(os.path.join(out,'html.list'),'w') as fh:
    for a,b in html: fh.write(f"{a}\t{b}\n")
with open(os.path.join(out,'asset.list'),'w') as fh:
    for a,b in asset: fh.write(f"{a}\t{b}\n")
with open(os.path.join(out,'astro.list'),'w') as fh:
    for a,b in astro: fh.write(f"{a}\t{b}\n")
print(f"{m['fileCount']} {m['totalBytes']} {m['sourceRevision'].get('commit','')}")
PY
)" || die_pre "manifest validation failed"
FILE_COUNT="${META%% *}"; rest="${META#* }"; TOTAL_BYTES="${rest%% *}"; SOURCE_COMMIT="${rest#* }"
log "manifest OK: $FILE_COUNT files, $TOTAL_BYTES bytes, commit $SOURCE_COMMIT"
[ "$(wc -l < "$STAGING/html.list")" = 16 ] || die_pre "expected 16 HTML pages in manifest"
[ "$(wc -l < "$STAGING/astro.list")" = 60 ] || die_pre "expected 60 _astro assets in manifest"
[ "$(wc -l < "$STAGING/asset.list")" = 61 ] || die_pre "expected 61 non-HTML assets (60 _astro + favicon.svg)"

# archive member validation BEFORE extraction
python3 - "$ST_ART" <<'PY' || die_pre "archive member validation failed"
import tarfile,sys,re
p=sys.argv[1]; seen=set()
with tarfile.open(p,'r:gz') as t:
    for m in t.getmembers():
        n=m.name
        if m.issym() or m.islnk() or not (m.isfile() or m.isdir()):
            sys.exit(f"non-regular archive member: {n}")
        if n.startswith('/') or n.startswith('-') or '..' in n.split('/'):
            sys.exit(f"unsafe archive path: {n}")
        base=n[2:] if n.startswith('./') else n
        if base in seen: sys.exit(f"duplicate archive member: {n}")
        seen.add(base)
print("archive members OK")
PY

# disk headroom
avail_kb="$(df -Pk "$(dirname "$V3_PARENT")" | awk 'NR==2{print $4}')"
need_kb=$(( (TOTAL_BYTES / 1024) * 3 + 20480 ))
[ "${avail_kb:-0}" -ge "$need_kb" ] || die_pre "insufficient disk: ${avail_kb:-0}KiB < ${need_kb}KiB"

# path safety for release + backup destinations
for d in "$(dirname "$V3_PARENT")" "$V3_PARENT"; do [ ! -L "$d" ] || die_pre "unsafe symlink ancestor: $d"; done
[ ! -L "$LEGACY_ROOT" ] || die_pre "legacy root is a symlink"
[ ! -L "$NGINX_CONF" ] || die_pre "live config is a symlink (unsupported)"
[ -f "$NGINX_CONF" ] || die_pre "live config missing: $NGINX_CONF"
[ -e "$V3_PARENT/releases/v3.0.0" ] && die_pre "release already exists: $V3_PARENT/releases/v3.0.0"
if [ -e "$V3_PARENT/current" ] && [ ! -L "$V3_PARENT/current" ]; then die_pre "current exists and is not a symlink"; fi

# origin reachability for baseline (must be live V2)
tmpb="$(mktemp)"; c0="$(http_get_url "$ORIGIN_URL" "/" "$tmpb")"; rc0=$?
[ $rc0 -eq 0 ] || die_pre "origin transport error during preflight (curl rc=$rc0)"
[ "$c0" = "200" ] || die_pre "origin preflight not 200 (got $c0)"; rm -f "$tmpb"

# ---------------- establish transaction + backup BEFORE any mutation ----------------
[ -d "$TX_ROOT" ] || mkdir -m 700 "$TX_ROOT" || die_pre "cannot create tx root"
TX_DIR="$(mktemp -d "$TX_ROOT/tx-$TS.XXXXXX")" || die_pre "cannot create tx dir"
chmod 700 "$TX_DIR"; TX_RECORD="$TX_DIR/record"
: > "$TX_RECORD"; chmod 600 "$TX_RECORD"   # root-owned 600 for the standalone rollback anchor check
[ -d "$BACKUP_ROOT" ] || mkdir -p "$BACKUP_ROOT" || die_pre "cannot create backup root"
BACKUP_DIR="$(mktemp -d "$BACKUP_ROOT/v3-pre-$TS.XXXXXX")" || die_pre "cannot create backup dir"
chmod 700 "$BACKUP_DIR"
ORIG_POINTER="$(readlink "$V3_PARENT/current" 2>/dev/null || echo absent)"
[ -z "$ORIG_POINTER" ] && ORIG_POINTER="absent"
if [ -e "$V3_PARENT/current" ] && [ -L "$V3_PARENT/current" ] && [ ! -e "$V3_PARENT/current" ]; then
  ORIG_POINTER="$(readlink "$V3_PARENT/current")"  # dangling original pointer preserved as target text
fi
ORIG_CONFIG_SHA="$(sha "$NGINX_CONF")"
cp --preserve=all "$NGINX_CONF" "$BACKUP_DIR/nginx-kingvamp.conf" || die_pre "backup config copy failed"
cp --preserve=all "$LEGACY_ROOT/index.html" "$BACKUP_DIR/index.html" || die_pre "backup legacy index copy failed"
[ ! -L "$BACKUP_DIR/nginx-kingvamp.conf" ] || die_pre "backup config became symlink"
[ "$(sha "$BACKUP_DIR/nginx-kingvamp.conf")" = "$ORIG_CONFIG_SHA" ] || die_pre "backup config sha mismatch"
cmp -s "$BACKUP_DIR/nginx-kingvamp.conf" "$NGINX_CONF" || die_pre "backup config not byte-identical to live"
{ echo "captured_utc=$TS"
  echo "orig_config_sha256=$ORIG_CONFIG_SHA"
  echo "orig_config_owner=$(stat -c '%U:%G %a' "$NGINX_CONF")"
  echo "orig_pointer=$ORIG_POINTER"
  echo "artifact_sha256=$ARTIFACT_SHA"; echo "manifest_sha256=$MANIFEST_SHA"
  echo "candidate_sha256=$CANDIDATE_SHA"; echo "source_commit=$SOURCE_COMMIT"
  echo "publication_date=$PUB_DATE"; } > "$BACKUP_DIR/RECORD.txt"
chmod 600 "$BACKUP_DIR/RECORD.txt"
record backup_dir "$BACKUP_DIR"; record tx_dir "$TX_DIR"
record orig_config_sha256 "$ORIG_CONFIG_SHA"; record orig_pointer "$ORIG_POINTER"
record artifact_sha256 "$ARTIFACT_SHA"; record manifest_sha256 "$MANIFEST_SHA"
record candidate_sha256 "$CANDIDATE_SHA"; record source_commit "$SOURCE_COMMIT"
record publication_date "$PUB_DATE"; record state "backup_verified"
cp "$BACKUP_DIR/RECORD.txt" "$TX_DIR/backup-record.txt"

# baseline legacy boundaries (fresh)
capture_legacy "$ORIGIN_URL" > "$TX_DIR/baseline-legacy.txt" 2>/dev/null || die_pre "baseline capture failed"
cp "$TX_DIR/baseline-legacy.txt" "$BACKUP_DIR/baseline-legacy.txt"
record state "baseline_captured"
log "backup + baseline ready: $BACKUP_DIR"

# =====================================================================
# Stage immutable release (root-owned, nginx-readable)
# =====================================================================
mkdir -m 755 -p "$V3_PARENT/releases" || die_pre "cannot create releases dir"
[ ! -L "$V3_PARENT/releases" ] || die_pre "releases dir is a symlink"
STAGE_RELEASE="$(mktemp -d "$V3_PARENT/.staging-$TS.XXXXXX")" || die_pre "cannot create release staging"
tar -xzf "$ST_ART" -C "$STAGE_RELEASE" --no-same-owner --no-same-permissions || die_pre "extraction failed"
[ -z "$(find "$STAGE_RELEASE" -type l -print -quit)" ] || die_pre "extracted symlink present"
[ -z "$(find "$STAGE_RELEASE" ! -type f ! -type d -print -quit)" ] || die_pre "extracted non-regular present"
python3 - "$ST_MAN" "$STAGE_RELEASE" <<'PY' || die_pre "extracted release does not match manifest"
import json,sys,os,hashlib
m=json.load(open(sys.argv[1])); root=sys.argv[2]
exp={f['path']:f['sha256'] for f in m['files']}
act={}
for dp,_,fs in os.walk(root):
    for fn in fs:
        full=os.path.join(dp,fn); rel=os.path.relpath(full,root)
        act[rel]=hashlib.sha256(open(full,'rb').read()).hexdigest()
if len(act)!=m['fileCount'] or set(act)!=set(exp): sys.exit("file set mismatch")
bad=[p for p in exp if act[p]!=exp[p]]
if bad: sys.exit(f"sha mismatch: {bad[:5]}")
print("release verified")
PY
find "$STAGE_RELEASE" -type d -exec chmod 755 {} +
find "$STAGE_RELEASE" -type f -exec chmod 644 {} +
if [ "$(id -u)" -eq 0 ]; then chown -R 0:0 "$STAGE_RELEASE"; fi
record state "release_staged"

# =====================================================================
# Mutations begin
# =====================================================================
RELEASE_DIR="$V3_PARENT/releases/v3.0.0"

# atomic current pointer
MUTATED=1
ln -s "$NEW_POINTER_TARGET" "$V3_PARENT/.current.tmp.$$" || fail_after_mutation "cannot create pointer tmp"
mv -Tf "$V3_PARENT/.current.tmp.$$" "$V3_PARENT/current" || fail_after_mutation "cannot switch pointer"
POINTER_CHANGED=1; record state "pointer_switched"

mv -T "$STAGE_RELEASE" "$RELEASE_DIR" || fail_after_mutation "cannot move release into place"
STAGE_RELEASE=""
record state "release_activated"
[ "$(readlink "$V3_PARENT/current")" = "$NEW_POINTER_TARGET" ] || fail_after_mutation "pointer target mismatch"
[ -z "$(find "$RELEASE_DIR" -type l -print -quit)" ] || fail_after_mutation "release contains symlink"
log "release activated: $RELEASE_DIR (root-owned, 755/644)"

# atomic config install
install_config_atomic "$ST_CAND" || fail_after_mutation "cannot install candidate config"
CONFIG_MODIFIED=1; record state "config_modified"
[ "$(sha "$NGINX_CONF")" = "$CANDIDATE_SHA" ] || fail_after_mutation "installed config sha mismatch"

# syntax validation
if ! nginx_validate >/dev/null 2>&1; then
  log "candidate config FAILED nginx -t; restoring original without reload"
  restored=1
  install_config_atomic "$BACKUP_DIR/nginx-kingvamp.conf" || restored=0
  [ "$(sha "$NGINX_CONF" 2>/dev/null)" = "$ORIG_CONFIG_SHA" ] || restored=0
  if [ "$ORIG_POINTER" = "absent" ]; then
    rm -f "$V3_PARENT/current" || restored=0
  else
    if ln -s "$ORIG_POINTER" "$V3_PARENT/.current.rb.$$" && mv -Tf "$V3_PARENT/.current.rb.$$" "$V3_PARENT/current"; then
      :
    else
      restored=0; rm -f "$V3_PARENT/.current.rb.$$"
    fi
  fi
  if [ "$restored" = 1 ]; then
    MUTATED=0; CONFIG_MODIFIED=0; POINTER_CHANGED=0
    log "original config + pointer restored on disk; running nginx untouched (no reload)"
    record state "validate_failed_restored"; exit 1
  else
    log "FAILED to fully restore after validation failure; attempting rollback"
    record state "validate_failed_restore_failed"; exit 1
  fi
fi
record state "config_validated"

# graceful reload
if ! nginx_reload; then
  fail_after_mutation "nginx reload failed"
fi
RELOADED=1; record state "nginx_reloaded"

# bounded readiness: graceful reload drains old workers; wait until / serves V3 identity
wait_for_v3_readiness() {
  local i out code rc want
  want="$(awk -F'\t' '$1=="index.html"{print $2}' "$STAGING/html.list")"
  for i in $(seq 1 40); do
    out="$(mktemp)"
    code="$(http_get_url "$BASE_URL" "/" "$out")"; rc=$?
    if [ $rc -eq 0 ] && [ "$code" = "200" ] && [ "$(sha "$out")" = "$want" ]; then rm -f "$out"; return 0; fi
    rm -f "$out"; sleep 0.5
  done
  return 1
}
wait_for_v3_readiness || fail_after_mutation "V3 readiness timeout after reload"
log "V3 readiness confirmed after reload"
record state "v3_ready"

CUTOVER_UTC="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
CUTOVER_CST="$(TZ=Asia/Shanghai date +%Y-%m-%dT%H:%M:%S%:z)"
record cutover_utc "$CUTOVER_UTC"; record cutover_cst "$CUTOVER_CST"
log "reloaded; cutover UTC=$CUTOVER_UTC CST=$CUTOVER_CST"

# =====================================================================
# Acceptance
# =====================================================================
ACCEPT_FAILS=0
afail() { log "ACCEPT FAIL: $*"; ACCEPT_FAILS=$((ACCEPT_FAILS + 1)); }

run_local_acceptance() {
  local out1 out2 rel sh url code rc hdr loc req
  # HTML pages (root index via /, others direct; 404 special)
  while IFS=$'\t' read -r rel sh; do
    [ -z "$rel" ] && continue
    [ "$rel" = "404.html" ] && continue
    if [ "$rel" = "index.html" ]; then url="/"; else url="/$rel"; fi
    out1="$(mktemp)"; code="$(http_get_url "$BASE_URL" "$url" "$out1")"; rc=$?
    if [ $rc -ne 0 ]; then afail "transport $url (curl rc=$rc)"; rm -f "$out1"; continue; fi
    [ "$code" = "200" ] || afail "$url expected 200 got $code"
    [ "$(sha "$out1")" = "$sh" ] || afail "$url body sha != manifest"
    rm -f "$out1"
  done < "$STAGING/html.list"

  # 404 page: external direct must be 404 (internal); scoped route must serve exact 404 body
  out1="$(mktemp)"; code="$(http_get_url "$BASE_URL" "/404.html" "$out1")"; rc=$?
  [ $rc -eq 0 ] || afail "/404.html transport rc=$rc"
  [ "$code" = "404" ] || afail "/404.html direct expected 404 got $code"; rm -f "$out1"
  local sh404; sh404="$(awk -F'\t' '$1=="404.html"{print $2}' "$STAGING/html.list")"
  out1="$(mktemp)"; code="$(http_get_url "$BASE_URL" "/notes/__acceptance_missing__/" "$out1")"; rc=$?
  if [ $rc -ne 0 ]; then afail "V3 404 transport rc=$rc"; else
    [ "$code" = "404" ] || afail "V3 unknown expected 404 got $code"
    [ "$(sha "$out1")" = "$sh404" ] || afail "V3 404 body sha != 404.html"
  fi; rm -f "$out1"

  # legacy unknown must NOT leak the V3 404 page
  out1="$(mktemp)"; http_get_url "$BASE_URL" "/nonexistent-check/" "$out1" >/dev/null; rc=$?
  if [ $rc -eq 0 ] && [ "$(sha "$out1")" = "$sh404" ]; then afail "legacy 404 leaked V3 page"; fi
  rm -f "$out1"

  # assets
  while IFS=$'\t' read -r rel sh; do
    [ -z "$rel" ] && continue
    out1="$(mktemp)"; code="$(http_get_url "$BASE_URL" "/$rel" "$out1")"; rc=$?
    if [ $rc -ne 0 ]; then afail "asset transport /$rel rc=$rc"; rm -f "$out1"; continue; fi
    [ "$code" = "200" ] || afail "asset /$rel expected 200 got $code"
    [ "$(sha "$out1")" = "$sh" ] || afail "asset /$rel sha != manifest"
    rm -f "$out1"
  done < "$STAGING/asset.list"

  # canonical redirects
  hdr="$(mktemp)"; code="$(http_headers "$BASE_URL" "/index.html" "$hdr")"; rc=$?
  if [ $rc -ne 0 ]; then afail "/index.html redirect transport rc=$rc"; else
    [ "$code" = "301" ] || afail "/index.html expected 301 got $code"
    loc="$(awk 'tolower($1)=="location:"{print $2}' "$hdr" | tr -d '\r' | tail -1)"
    [ "$loc" = "/" ] || afail "/index.html Location expected / got '$loc'"
  fi; rm -f "$hdr"
  hdr="$(mktemp)"; code="$(http_headers "$BASE_URL" "/about" "$hdr")"; rc=$?
  if [ $rc -eq 0 ] && [ "$code" != "301" ]; then afail "/about expected 301 got $code"; fi; rm -f "$hdr"

  # publication identity (date derived from owner-verified metadata)
  out1="$(mktemp)"; code="$(http_get_url "$BASE_URL" "/projects/kingvamp-site-v3/" "$out1")"; rc=$?
  if [ $rc -ne 0 ]; then afail "P-0001 transport rc=$rc"; else
    [ "$code" = "200" ] || afail "P-0001 expected 200 got $code"
    grep -q 'P-0001' "$out1" || afail "P-0001 id missing"
    grep -q '首次发布' "$out1" || afail "P-0001 publication label missing"
    grep -q "$PUB_DATE" "$out1" || afail "P-0001 date $PUB_DATE missing"
  fi; rm -f "$out1"

  # legacy baseline equality
  capture_legacy "$BASE_URL" > "$TX_DIR/post-legacy.txt" 2>/dev/null
  diff -q "$TX_DIR/baseline-legacy.txt" "$TX_DIR/post-legacy.txt" >/dev/null \
    || afail "legacy boundaries differ from baseline"
}

run_external_acceptance() {
  local out code rc i
  [ "$SKIP_EXTERNAL" = 1 ] && { log "external HTTPS check skipped (test mode)"; return 0; }
  for i in 1 2 3 4 5; do
    out="$(mktemp)"
    code="$(http_external "${EXTERNAL_URL}/?__accept=$(date +%s)-$i" "$out")"; rc=$?
    if [ $rc -eq 0 ] && [ "$code" = "200" ] && grep -q '个人数字档案馆' "$out"; then
      log "external HTTPS OK (HTTP 200, V3 content)"; rm -f "$out"; return 0
    fi
    rm -f "$out"; sleep 2
  done
  afail "external HTTPS acceptance failed after retries"
}

if ! run_local_acceptance; then :; fi
run_external_acceptance
[ "$ACCEPT_FAILS" -eq 0 ] || fail_after_mutation "acceptance pass 1 failed ($ACCEPT_FAILS)"
record state "acceptance_pass1"

log "bounded second acceptance pass in ${SECOND_PASS_DELAY}s"
sleep "$SECOND_PASS_DELAY"
if ! run_local_acceptance; then :; fi
run_external_acceptance
[ "$ACCEPT_FAILS" -eq 0 ] || fail_after_mutation "acceptance pass 2 failed ($ACCEPT_FAILS)"
record state "acceptance_pass2"
ACCEPTED=1; record state "acceptance_completed"

# =====================================================================
# Success (only after mandatory acceptance)
# =====================================================================
cat <<SUMMARY

================ V3.0.0 RELEASE SUMMARY ================
result                 : V3 LIVE — PRODUCTION ACCEPTANCE PASSED
source_commit          : $SOURCE_COMMIT
artifact_sha256        : $ARTIFACT_SHA
release_dir            : $RELEASE_DIR
current_pointer        : $(readlink "$V3_PARENT/current")
backup_dir             : $BACKUP_DIR
transaction_record     : $TX_RECORD
cutover_utc            : $CUTOVER_UTC
cutover_cst(UTC+08:00) : $CUTOVER_CST
nginx_config_sha256    : $(sha "$NGINX_CONF")
=======================================================
SUMMARY
exit 0