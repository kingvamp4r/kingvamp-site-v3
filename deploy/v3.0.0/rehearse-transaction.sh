#!/usr/bin/env bash
# Disposable, real-Nginx rehearsal of the apply/rollback transaction with failure injection.
# Non-root, unprivileged ports, synthetic roots. Touches NO production state.
# Usage: bash rehearse-transaction.sh /path/to/artifact.tar.gz /path/to/manifest.json /path/to/nginx-kingvamp.candidate
set -uo pipefail

ART="${1:-}"; MAN="${2:-}"; CAND="${3:-}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APPLY_SRC="$HERE/apply-release.sh"; ROLLBACK_SRC="$HERE/rollback-v2.sh"
NGINX=/usr/sbin/nginx
[ -f "$ART" ] && [ -f "$MAN" ] && [ -f "$CAND" ] || { echo "usage: $0 ARTIFACT MANIFEST CANDIDATE"; exit 1; }

BASE="$(mktemp -d /tmp/kv-tx.XXXXXX)"
MOCK_PID=""; WRONG_PID=""; NGX_PIDFILE=""
PASSED=0; FAILED=0
ok()   { echo "  PASS: $*"; PASSED=$((PASSED+1)); }
bad()  { echo "  FAIL: $*"; FAILED=$((FAILED+1)); }
chk_rc() { [ "$1" = "$2" ] && ok "$3 (rc=$1)" || bad "$3 (rc=$1 want $2)"; }
has()  { grep -q -- "$2" "$1" && ok "$3" || bad "$3 (missing: $2)"; }
hasnt() { grep -q -- "$2" "$1" && bad "$3 (unexpected: $2)" || ok "$3"; }
cleanup(){ [ -n "$MOCK_PID" ] && kill "$MOCK_PID" 2>/dev/null; [ -n "$WRONG_PID" ] && kill "$WRONG_PID" 2>/dev/null; stop_nginx; [ "${KEEP:-0}" = 1 ] || rm -rf "$BASE"; }
trap cleanup EXIT
echo "BASE=$BASE"

# backend mock: 200 for all
python3 -c '
import http.server,socketserver
class H(http.server.BaseHTTPRequestHandler):
  def _r(self):
    self.send_response(200); self.send_header("Content-Type","text/plain"); self.end_headers()
    if self.command!="HEAD": self.wfile.write(b"MOCKUP")
  do_GET=_r; do_POST=_r; do_HEAD=_r
  def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
socketserver.TCPServer(("127.0.0.1",18765),H).serve_forever()' & MOCK_PID=$!
# wrong-content server (for HTTP mismatch injection)
python3 -c '
import http.server,socketserver
class H(http.server.BaseHTTPRequestHandler):
  def do_GET(self):
    self.send_response(200); self.send_header("Content-Type","text/html"); self.end_headers(); self.wfile.write(b"WRONG")
  def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
socketserver.TCPServer(("127.0.0.1",18790),H).serve_forever()' & WRONG_PID=$!
sleep 0.6

stop_nginx(){ [ -n "$NGX_PIDFILE" ] && "$NGINX" -s quit -c "$NGX_CONF" -p "$ENV" 2>/dev/null; sleep 0.3; NGX_PIDFILE=""; }

transform() { # input output port  (writes exif snippet to $ENV/exif.conf)
  python3 - "$1" "$2" "$ENV" "$3" <<'PY'
import sys,re
src,dst,env,port=sys.argv[1:5]
t=open(src).read()
t=t.replace('/var/www/kingvamp-v3', env+'/var/www/kingvamp-v3')
t=re.sub(r'/var/www/kingvamp(?!-v3)', env+'/var/www/kingvamp', t)
open(env+'/exif.conf','w').write("""location = /api/exif-editor/starting-point { access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host; proxy_set_header X-Real-IP $remote_addr; proxy_set_header Connection ""; proxy_http_version 1.1; }
location = /api/exif-editor/stats { access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host; }
location = /api/exif-editor/events { access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host; }
""")
t=t.replace('/etc/nginx/snippets/kingvamp-exif-editor-location.conf', env+'/exif.conf')
t=re.sub(r'127\.0\.0\.1:(8765|8766|8767|8768|8787)','127.0.0.1:18765',t)
t=re.sub(r'^\s*listen \[::\]:80.*$\n?','',t,flags=re.M)
t=re.sub(r'listen 80( default_server)?;', lambda m:'listen 127.0.0.1:'+port+(m.group(1) or '')+';', t)
open(dst,'w').write(t)
PY
}

setup_env() { # name port [badcand]
  NAME="$1"; PORT="$2"; BAD="${3:-0}"
  ENV="$BASE/$NAME"; mkdir -p "$ENV"/{var/www,backups,tx,stage,bin,logs,body,proxy,fastcgi,uwsgi,scgi,bundle}
  V2ROOT="$ENV/var/www/kingvamp"; V3P="$ENV/var/www/kingvamp-v3"
  mkdir -p "$V2ROOT"/{admin,content,ics_admin,math,mathnotes,tarot,test/typeofpsnlty,ent} "$V3P"
  printf '<title>Kingvamp</title> V2_HOMEPAGE\n' > "$V2ROOT/index.html"; echo V2_MATH > "$V2ROOT/math/index.html"
  echo V2_TAROT > "$V2ROOT/tarot/index.html"; echo V2_ADMIN > "$V2ROOT/admin/index.html"
  echo V2_ICS > "$V2ROOT/ics_admin/index.html"; echo V2_CATALOG > "$V2ROOT/mathnotes/catalog.js"
  echo '{"ok":true}' > "$V2ROOT/content/wyse-telemetry.json"
  echo V2_TYPEOF > "$V2ROOT/test/typeofpsnlty/index.html"; echo V2_ENT > "$V2ROOT/ent/index.html"
  ssh_dummy=0
  cat /etc/nginx/sites-available/kingvamp > "$ENV/original.raw"
  transform "$ENV/original.raw" "$ENV/original.vhost" "$PORT"
  cp "$ENV/original.vhost" "$ENV/vhost.conf"
  NGX_CONF="$ENV/nginx.conf"
  cat > "$NGX_CONF" <<EOF
worker_processes 1;
pid $ENV/nginx.pid;
error_log $ENV/logs/error.log warn;
events { worker_connections 256; }
http {
  include /etc/nginx/mime.types;
  access_log $ENV/logs/access.log;
  client_body_temp_path $ENV/body; proxy_temp_path $ENV/proxy;
  fastcgi_temp_path $ENV/fastcgi; uwsgi_temp_path $ENV/uwsgi; scgi_temp_path $ENV/scgi;
  include $ENV/vhost.conf;
}
EOF
  if [ "$BAD" = 1 ]; then
    printf 'server {\n listen 127.0.0.1:%s default_server;\n server_name _;\n location / { try_files ; }\n' "$PORT" > "$ENV/candidate.bad"
    cp "$ENV/candidate.bad" "$ENV/bundle/nginx-kingvamp.candidate"
  else
    transform "$CAND" "$ENV/good.vhost" "$PORT"
    cp "$ENV/good.vhost" "$ENV/bundle/nginx-kingvamp.candidate"
  fi
  cp "$ART" "$ENV/bundle/kingvamp-site-v3.0.0.tar.gz"
  cp "$MAN" "$ENV/bundle/v3.0.0-manifest.json"
  cp "$APPLY_SRC" "$ENV/bundle/apply-release.sh"
  cp "$ROLLBACK_SRC" "$ENV/bundle/rollback-v2.sh"
  cat > "$ENV/bin/nginx-test.sh" <<EOF
#!/usr/bin/env bash
exec $NGINX -t -c $NGX_CONF -p $ENV
EOF
  cat > "$ENV/bin/nginx-reload.sh" <<EOF
#!/usr/bin/env bash
exec $NGINX -s reload -c $NGX_CONF -p $ENV
EOF
  chmod +x "$ENV/bin/"*.sh
  NGX_PIDFILE="$ENV/nginx.pid"
  "$NGINX" -t -c "$NGX_CONF" -p "$ENV" >/dev/null 2>&1 || { echo "setup nginx -t failed for $NAME"; cat "$ENV/logs/error.log" 2>/dev/null; return 1; }
  "$NGINX" -c "$NGX_CONF" -p "$ENV" || { echo "setup nginx start failed"; return 1; }
  for i in $(seq 1 50); do curl -s -o /dev/null -H 'Host: kingvamp.asia' "http://127.0.0.1:$PORT/" && break; sleep 0.1; done
}

run_apply() { # extra env... ; sets RC/OUT
  local name="$1"; shift
  local b="$ENV/bundle"
  OUT="$ENV/apply.out"
  env KV_TEST_MODE=1 KV_TEST_ROOT="$ENV" \
      KV_V3_PARENT="$ENV/var/www/kingvamp-v3" KV_LEGACY_ROOT="$ENV/var/www/kingvamp" \
      KV_BACKUP_ROOT="$ENV/backups" KV_TX_ROOT="$ENV/tx" KV_NGINX_CONF="$ENV/vhost.conf" \
      KV_NGINX_TEST_CMD="$ENV/bin/nginx-test.sh" KV_NGINX_RELOAD_CMD="$ENV/bin/nginx-reload.sh" \
      KV_BASE_URL="${ABASE:-http://127.0.0.1:$PORT}" KV_V2_BASE_URL="${VBASE:-http://127.0.0.1:$PORT}" \
      KV_HOST=kingvamp.asia KV_SECOND_PASS_DELAY=0 "$@" \
      bash "$b/apply-release.sh" --bundle-dir "$b" \
        --script-sha256 "$(sha256sum "$b/apply-release.sh" | awk '{print $1}')" \
        --artifact-sha256 "$(sha256sum "$b/kingvamp-site-v3.0.0.tar.gz" | awk '{print $1}')" \
        --manifest-sha256 "$(sha256sum "$b/v3.0.0-manifest.json" | awk '{print $1}')" \
        --candidate-sha256 "$(sha256sum "$b/nginx-kingvamp.candidate" | awk '{print $1}')" \
        --publication-date 2026-12-10 --second-pass-delay 0 > "$OUT" 2>&1
  RC=$?
}

vhost_sha(){ sha256sum "$ENV/vhost.conf" | awk '{print $1}'; }
same(){ [ "$1" = "$2" ] && ok "$3" || bad "$3 ($1 != $2)"; }
body(){ curl -s -H "Host: kingvamp.asia" "http://127.0.0.1:$PORT$1"; }

# ---------------- scenarios ----------------
echo "== 1 happy path =="
setup_env happy 18101 0
ORIG_SHA="$(sha256sum "$ENV/vhost.conf" | awk '{print $1}')"; CAND_SHA="$(sha256sum "$ENV/bundle/nginx-kingvamp.candidate" | awk '{print $1}')"
run_apply happy
chk_rc "$RC" 0 "happy rc"; has "$ENV/apply.out" "V3 LIVE" "happy success message"
same "$(readlink "$ENV/var/www/kingvamp-v3/current" 2>/dev/null)" "releases/v3.0.0" "pointer -> v3.0.0"
same "$(vhost_sha)" "$CAND_SHA" "candidate installed"
body "/" | grep -q '个人数字档案馆' && ok "V3 homepage served" || bad "V3 homepage NOT served"
TX_RECORD_HAPPY="$(ls -1d "$ENV"/tx/tx-* 2>/dev/null | head -1)/record"
stop_nginx

echo "== 2 invalid candidate config =="
setup_env badcfg 18102 1
ORIG_SHA="$(sha256sum "$ENV/vhost.conf" | awk '{print $1}')"
run_apply badcfg
[ "$RC" -ne 0 ] && ok "invalid-config rc nonzero ($RC)" || bad "invalid-config rc=0"
hasnt "$ENV/apply.out" "V3 LIVE" "no false V3 LIVE"
same "$(vhost_sha)" "$ORIG_SHA" "original config restored on disk"
[ ! -e "$ENV/var/www/kingvamp-v3/current" ] && ok "pointer absent after abort" || bad "pointer present after abort"
body "/" | grep -q V2_HOMEPAGE && ok "nginx still serves V2 (no reload)" || bad "nginx not V2 after abort"
stop_nginx

echo "== 3 failed reload =="
setup_env badreload 18103 0
ORIG_SHA="$(sha256sum "$ENV/vhost.conf" | awk '{print $1}')"
printf '#!/usr/bin/env bash\nexit 1\n' > "$ENV/bin/nginx-reload.sh.bad"; chmod +x "$ENV/bin/nginx-reload.sh.bad"
run_apply badreload KV_NGINX_RELOAD_CMD="$ENV/bin/nginx-reload.sh.bad"
[ "$RC" -ne 0 ] && ok "failed-reload rc nonzero ($RC)" || bad "failed-reload rc=0"
hasnt "$ENV/apply.out" "V3 LIVE" "no false V3 LIVE on reload failure"
has "$ENV/apply.out" "UNVERIFIED" "reports UNVERIFIED when rollback reload fails"
same "$(vhost_sha)" "$ORIG_SHA" "config restored after reload failure"
stop_nginx

echo "== 4 curl transport failure after reload =="
setup_env transport 18104 0
ORIG_SHA="$(sha256sum "$ENV/vhost.conf" | awk '{print $1}')"
ABASE="http://127.0.0.1:59999" VBASE="http://127.0.0.1:18104" run_apply transport
[ "$RC" -ne 0 ] && ok "transport-fail rc nonzero ($RC)" || bad "transport-fail rc=0"
hasnt "$ENV/apply.out" "V3 LIVE" "no false V3 LIVE on transport failure"
has "$ENV/apply.out" "ROLLBACK VERIFIED" "rollback verified to V2"
same "$(vhost_sha)" "$ORIG_SHA" "config restored"
[ ! -e "$ENV/var/www/kingvamp-v3/current" ] && ok "pointer restored absent" || bad "pointer not restored"
body "/" | grep -q V2_HOMEPAGE && ok "V2 served after rollback" || bad "V2 not served after rollback"
stop_nginx

echo "== 5 HTTP acceptance mismatch =="
setup_env mismatch 18105 0
ORIG_SHA="$(sha256sum "$ENV/vhost.conf" | awk '{print $1}')"
ABASE="http://127.0.0.1:18790" VBASE="http://127.0.0.1:18105" run_apply mismatch
[ "$RC" -ne 0 ] && ok "mismatch rc nonzero ($RC)" || bad "mismatch rc=0"
hasnt "$ENV/apply.out" "V3 LIVE" "no false V3 LIVE on mismatch"
has "$ENV/apply.out" "ROLLBACK VERIFIED" "rollback verified to V2"
same "$(vhost_sha)" "$ORIG_SHA" "config restored"
body "/" | grep -q V2_HOMEPAGE && ok "V2 served after rollback" || bad "V2 not served"
stop_nginx

echo "== 6 failed restoration command =="
setup_env badrestore 18106 0
ABASE="http://127.0.0.1:59999" VBASE="http://127.0.0.1:18106" run_apply badrestore KV_TEST_INJECT_RESTORE_FAIL=1
[ "$RC" -ne 0 ] && ok "restore-fail rc nonzero ($RC)" || bad "restore-fail rc=0"
hasnt "$ENV/apply.out" "V3 LIVE" "no false V3 LIVE on restore failure"
hasnt "$ENV/apply.out" "ROLLBACK VERIFIED" "no false rollback-success"
has "$ENV/apply.out" "UNVERIFIED" "reports UNVERIFIED"
stop_nginx

echo "== 7 standalone rollback (verified) =="
setup_env rb 18107 0
run_apply rb
chk_rc "$RC" 0 "pre-rollback apply rc"
TXR="$(ls -1d "$ENV"/tx/tx-* 2>/dev/null | head -1)/record"
env KV_TEST_MODE=1 KV_V3_PARENT="$ENV/var/www/kingvamp-v3" KV_NGINX_CONF="$ENV/vhost.conf" \
    KV_NGINX_TEST_CMD="$ENV/bin/nginx-test.sh" KV_NGINX_RELOAD_CMD="$ENV/bin/nginx-reload.sh" \
    KV_BASE_URL="http://127.0.0.1:18107" KV_HOST=kingvamp.asia \
    bash "$ENV/bundle/rollback-v2.sh" --tx-record "$TXR" > "$ENV/rollback.out" 2>&1
RRC=$?
chk_rc "$RRC" 0 "rollback rc"; has "$ENV/rollback.out" "ROLLBACK VERIFIED" "rollback success message"
body "/" | grep -q V2_HOMEPAGE && ok "V2 served after standalone rollback" || bad "V2 not served"
stop_nginx

echo "== 8 rollback refuses tampered backup =="
setup_env rbtamper 18108 0
run_apply rbtamper
TXR="$(ls -1d "$ENV"/tx/tx-* 2>/dev/null | head -1)/record"
BKDIR="$(sed -n 's/^backup_dir=//p' "$TXR" | head -1)"
printf 'tampered\n' >> "$BKDIR/nginx-kingvamp.conf"
env KV_TEST_MODE=1 KV_V3_PARENT="$ENV/var/www/kingvamp-v3" KV_NGINX_CONF="$ENV/vhost.conf" \
    KV_NGINX_TEST_CMD="$ENV/bin/nginx-test.sh" KV_NGINX_RELOAD_CMD="$ENV/bin/nginx-reload.sh" \
    KV_BASE_URL="http://127.0.0.1:18108" KV_HOST=kingvamp.asia \
    bash "$ENV/bundle/rollback-v2.sh" --tx-record "$TXR" > "$ENV/rollback.out" 2>&1
RRC=$?
[ "$RRC" -ne 0 ] && ok "tampered rollback rc nonzero ($RRC)" || bad "tampered rollback rc=0"
hasnt "$ENV/rollback.out" "ROLLBACK VERIFIED" "no false rollback success on tamper"
stop_nginx

echo "== 9 rollback requires explicit anchor (no default) =="
env KV_TEST_MODE=1 KV_V3_PARENT="$BASE/rb/var/www/kingvamp-v3" KV_NGINX_CONF="$BASE/rb/vhost.conf" \
    KV_NGINX_TEST_CMD=/bin/true KV_NGINX_RELOAD_CMD=/bin/true KV_BASE_URL="http://127.0.0.1:1" \
    bash "$ROLLBACK_SRC" > "$BASE/noarg.out" 2>&1
[ "$?" -ne 0 ] && ok "rollback without anchor refuses" || bad "rollback accepted without anchor"
has "$BASE/noarg.out" "provide --tx-record" "explicit refusal message"

echo
echo "RESULT: passed=$PASSED failed=$FAILED"
[ "$FAILED" -eq 0 ]