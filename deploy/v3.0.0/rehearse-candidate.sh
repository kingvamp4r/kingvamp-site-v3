#!/usr/bin/env bash
# Real isolated Nginx rehearsal of deploy/v3.0.0/nginx-kingvamp.candidate.
# Non-root, unprivileged port, synthetic V2 legacy tree, mock upstream. Touches NO production state.
# Usage: bash rehearse-candidate.sh /path/to/dist [/path/to/nginx-kingvamp.candidate]
set -euo pipefail

DIST_DIR="${1:-}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CANDIDATE="${2:-$HERE/nginx-kingvamp.candidate}"
NGINX_BIN="${NGINX_BIN:-/usr/sbin/nginx}"
[ -n "$DIST_DIR" ] && [ -d "$DIST_DIR" ] || { echo "usage: $0 /path/to/dist [candidate.conf]"; exit 1; }
[ -f "$CANDIDATE" ] || { echo "candidate not found: $CANDIDATE"; exit 1; }

TMP="$(mktemp -d)"
BACKEND_PID=""
cleanup() {
  "$NGINX_BIN" -s quit -c "$TMP/active.conf" -p "$TMP" 2>/dev/null || true
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

# ---- synthetic V2 legacy tree + V3 release ----
V2="$TMP/var/www/kingvamp"
V3P="$TMP/var/www/kingvamp-v3"
V3R="$V3P/releases/v3.0.0"
V3C="$V3P/current"
mkdir -p "$V2"/{admin,content,ics_admin,math,mathnotes,tarot,test/typeofpsnlty,ent} "$TMP/srv/storage/MathReader" "$V3R" "$TMP/logs" "$TMP/body" "$TMP/proxy" "$TMP/fastcgi" "$TMP/uwsgi" "$TMP/scgi"
echo "V2_HOMEPAGE" > "$V2/index.html"
echo "V2_MATH" > "$V2/math/index.html"
echo "V2_TAROT" > "$V2/tarot/index.html"
echo "V2_ADMIN" > "$V2/admin/index.html"
echo "V2_ICS" > "$V2/ics_admin/index.html"
echo "V2_CATALOG" > "$V2/mathnotes/catalog.js"
echo '{"ok":true}' > "$V2/content/wyse-telemetry.json"
echo "V2_TYPEOF" > "$V2/test/typeofpsnlty/index.html"
echo "V2_ENT" > "$V2/ent/index.html"
echo "MATHREADER" > "$TMP/srv/storage/MathReader/index.html"
ln -s "$TMP/srv/storage/MathReader" "$V2/library"
cp -a "$DIST_DIR/." "$V3R/"
ln -s "releases/v3.0.0" "$V3P/.current.tmp"
mv -Tf "$V3P/.current.tmp" "$V3C"

# ---- mock upstream (200 for every method/path) ----
python3 -c '
import http.server, socketserver
class H(http.server.BaseHTTPRequestHandler):
    def _r(self):
        self.send_response(200); self.send_header("Content-Type","text/plain"); self.end_headers()
        if self.command != "HEAD": self.wfile.write(b"MOCKUP")
    do_GET=_r; do_POST=_r; do_HEAD=_r
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
socketserver.TCPServer(("127.0.0.1",18765),H).serve_forever()
' &
BACKEND_PID=$!
sleep 0.5

# ---- transform candidate -> runnable http config ----
python3 - "$CANDIDATE" "$TMP" > "$TMP/active.conf" <<'PY'
import sys, re
cand_path, tmp = sys.argv[1], sys.argv[2]
text = open(cand_path).read()
# redirect absolute roots into temp (longest path first, guard against -v3 suffix)
text = text.replace('/var/www/kingvamp-v3', tmp + '/var/www/kingvamp-v3')
text = re.sub(r'/var/www/kingvamp(?!-v3)', tmp + '/var/www/kingvamp', text)
# exif snippet -> local replica
snip = tmp + '/snippets-exif.conf'
open(snip, 'w').write("""location = /api/exif-editor/starting-point {
    access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr; proxy_set_header X-Forwarded-For "";
    proxy_set_header Connection ""; proxy_http_version 1.1; add_header Cache-Control "no-store" always;
}
location = /api/exif-editor/stats { access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host; }
location = /api/exif-editor/events { access_log off; proxy_pass http://127.0.0.1:18765; proxy_set_header Host $host; }
""")
text = text.replace('/etc/nginx/snippets/kingvamp-exif-editor-location.conf', snip)
# upstream ports -> mock
text = re.sub(r'127\.0\.0\.1:(8765|8766|8767|8768|8787)', '127.0.0.1:18765', text)
# listeners
text = re.sub(r'^\s*listen \[::\]:80.*$\n?', '', text, flags=re.M)
text = re.sub(r'listen 80( default_server)?;',
              lambda m: 'listen 127.0.0.1:18080' + (m.group(1) or '') + ';', text)
print(f"""worker_processes 1;
pid {tmp}/nginx.pid;
error_log {tmp}/logs/error.log warn;
events {{ worker_connections 128; }}
http {{
  include /etc/nginx/mime.types;
  access_log {tmp}/logs/access.log;
  client_body_temp_path {tmp}/body; proxy_temp_path {tmp}/proxy;
  fastcgi_temp_path {tmp}/fastcgi; uwsgi_temp_path {tmp}/uwsgi; scgi_temp_path {tmp}/scgi;
{text}
}}""")
PY

"$NGINX_BIN" -t -c "$TMP/active.conf" -p "$TMP" >/dev/null
"$NGINX_BIN" -c "$TMP/active.conf" -p "$TMP"
sleep 0.6

fail=0
code(){ curl -s -o /dev/null -w '%{http_code}' -H "Host: ${2:-kingvamp.asia}" "http://127.0.0.1:18080${1}"; }
body(){ curl -s -H "Host: ${2:-kingvamp.asia}" "http://127.0.0.1:18080${1}"; }
ck(){ local p="$1" want="$2" host="${3:-kingvamp.asia}" got; got="$(code "$p" "$host")"; if [ "$got" != "$want" ]; then echo "FAIL $p (Host $host) want $want got $got"; fail=1; fi; }

# V3 routes
ck "/" 200; ck "/index.html" 301; ck "/notes/" 200; ck "/projects/" 200
ck "/projects/kingvamp-site-v3/" 200; ck "/lab/" 200; ck "/about/" 200
ck "/infrastructure/" 200; ck "/changelog/" 200; ck "/favicon.svg" 200
body "/" | grep -q '个人数字档案馆' || { echo "FAIL V3 homepage marker"; fail=1; }
# V3-scoped 404 body
ck "/notes/does-not-exist/" 404
body "/notes/does-not-exist/" | grep -q 'HTTP 404 · NOT FOUND' || { echo "FAIL V3 404 body not served"; fail=1; }
# legacy unknown must use DEFAULT nginx 404 (not V3 page) -> scoping preserved
ck "/nonexistent-check/" 404
if body "/nonexistent-check/" | grep -q 'HTTP 404 · NOT FOUND'; then echo "FAIL legacy 404 leaked V3 page"; fail=1; fi
# every generated asset
while read -r a; do ck "/$a" 200; done < <(cd "$V3R" && find _astro -type f)
# legacy preserved
ck "/math/" 200; ck "/mathnotes/catalog.js" 200; ck "/mathnotes/scan" 405
ck "/tarot/" 200; ck "/tarot-api/ping" 200; ck "/content/wyse-telemetry.json" 200
ck "/admin/" 200; ck "/library/" 200; ck "/ics_admin/" 200; ck "/mailtrack/" 200
ck "/monitor/" 200; ck "/test/typeofpsnlty/" 200; ck "/api/exif-editor/starting-point" 200
ck "/" 200 "ent.kingvamp.asia"
# no-trailing-slash behavior info (accept 200 or 301)
nslash="$(code "/about")"; echo "INFO /about (no slash) -> $nslash"
[ "$nslash" = "200" ] || [ "$nslash" = "301" ] || { echo "FAIL /about unexpected $nslash"; fail=1; }

# ---- rollback rehearsal: V2-only config ----
cat > "$TMP/v2.conf" <<EOF
worker_processes 1;
pid $TMP/nginx.pid;
error_log $TMP/logs/error.log warn;
events { worker_connections 128; }
http {
  include /etc/nginx/mime.types;
  access_log $TMP/logs/access.log;
  client_body_temp_path $TMP/body; proxy_temp_path $TMP/proxy;
  fastcgi_temp_path $TMP/fastcgi; uwsgi_temp_path $TMP/uwsgi; scgi_temp_path $TMP/scgi;
  server {
    listen 127.0.0.1:18080 default_server;
    server_name kingvamp.asia _;
    root $V2;
    location / { try_files \$uri \$uri/ =404; }
  }
}
EOF
"$NGINX_BIN" -t -c "$TMP/v2.conf" -p "$TMP" >/dev/null
"$NGINX_BIN" -s quit -c "$TMP/active.conf" -p "$TMP" 2>/dev/null || true
sleep 0.4
"$NGINX_BIN" -c "$TMP/v2.conf" -p "$TMP"
sleep 0.6
[ "$(curl -s -H 'Host: kingvamp.asia' http://127.0.0.1:18080/)" = "V2_HOMEPAGE" ] || { echo "FAIL rollback V2 homepage"; fail=1; }
ck "/math/" 200

if [ "$fail" -ne 0 ]; then echo "REHEARSAL FAILED"; exit 1; fi
echo "REHEARSAL PASSED (nginx $( ${NGINX_BIN} -v 2>&1 | awk '{print $3}'))"
