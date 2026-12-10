#!/usr/bin/env bash
set -euo pipefail

if ! command -v nginx >/dev/null 2>&1; then
  echo "nginx binary not found; cannot run real Nginx rehearsal."
  exit 1
fi

REPO_ROOT="$(pwd)"
DIST_DIR="${REPO_ROOT}/dist"
if [ ! -d "${DIST_DIR}" ]; then
  echo "dist/ missing; run npm run build first."
  exit 1
fi

TMP_DIR="$(mktemp -d)"
NGINX_PID=""
BACKEND_PID=""

cleanup() {
  if [ -n "${NGINX_PID}" ] && kill -0 "${NGINX_PID}" 2>/dev/null; then
    kill "${NGINX_PID}" 2>/dev/null || true
  fi
  if [ -n "${BACKEND_PID}" ] && kill -0 "${BACKEND_PID}" 2>/dev/null; then
    kill "${BACKEND_PID}" 2>/dev/null || true
  fi
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

echo "Nginx version: $(nginx -v 2>&1)"

# 1. Synthetic V2 shared root & V3 release directory
V2_ROOT="${TMP_DIR}/var/www/kingvamp"
V3_RELEASES="${TMP_DIR}/var/www/kingvamp-v3/releases"
V3_CURRENT="${TMP_DIR}/var/www/kingvamp-v3/current"
mkdir -p "${V2_ROOT}"/{admin,content,ics_admin,math,mathnotes,tarot,test/typeofpsnlty,ent} "${TMP_DIR}/srv/storage/MathReader" "${V3_RELEASES}/v3.0.0-rc.1"

echo "V2_HOMEPAGE" > "${V2_ROOT}/index.html"
echo "MATH_APP" > "${V2_ROOT}/math/index.html"
echo "MATHNOTES_CATALOG" > "${V2_ROOT}/mathnotes/catalog.js"
echo "TAROT_APP" > "${V2_ROOT}/tarot/index.html"
echo '{"ok":true}' > "${V2_ROOT}/content/wyse-telemetry.json"
echo "ADMIN_UI" > "${V2_ROOT}/admin/index.html"
echo "ICS_ADMIN_UI" > "${V2_ROOT}/ics_admin/index.html"
echo "TYPEOFPSNLTY_L0007" > "${V2_ROOT}/test/typeofpsnlty/index.html"
echo "MATHREADER_LIB" > "${TMP_DIR}/srv/storage/MathReader/index.html"
ln -s "${TMP_DIR}/srv/storage/MathReader" "${V2_ROOT}/library"
echo "ENT_SUB" > "${V2_ROOT}/ent/index.html"

cp -a "${DIST_DIR}/." "${V3_RELEASES}/v3.0.0-rc.1/"
ln -s "${V3_RELEASES}/v3.0.0-rc.1" "${TMP_DIR}/var/www/kingvamp-v3/.current.tmp.$$"
mv -Tf "${TMP_DIR}/var/www/kingvamp-v3/.current.tmp.$$" "${V3_CURRENT}"

# 2. Synthetic upstream HTTP server on 127.0.0.1:18765
node -e '
const http = require("node:http");
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("UPSTREAM:" + req.method + ":" + req.url);
});
server.listen(18765, "127.0.0.1");
' &
BACKEND_PID=$!
sleep 0.5

# 3. Write V2 config and V3 candidate config
cat > "${TMP_DIR}/nginx-v2.conf" <<EOF
worker_processes 1;
pid ${TMP_DIR}/nginx.pid;
error_log ${TMP_DIR}/error.log warn;
events { worker_connections 64; }
http {
  include /etc/nginx/mime.types;
  access_log ${TMP_DIR}/access.log;
  server {
    listen 18080 default_server;
    server_name kingvamp.asia _;
    root ${V2_ROOT};
    location / { try_files \$uri \$uri/ =404; }
  }
}
EOF

cat > "${TMP_DIR}/nginx-v3.conf" <<EOF
worker_processes 1;
pid ${TMP_DIR}/nginx.pid;
error_log ${TMP_DIR}/error.log warn;
events { worker_connections 64; }
http {
  include /etc/nginx/mime.types;
  access_log ${TMP_DIR}/access.log;

  server {
    listen 18080;
    server_name ent.kingvamp.asia;
    root ${V2_ROOT}/ent;
    location / { try_files \$uri \$uri/ =404; }
  }

  server {
    listen 18080 default_server;
    server_name kingvamp.asia www.kingvamp.asia _;
    root ${V2_ROOT};

    error_page 404 /404.html;
    location = /404.html {
      root ${V3_CURRENT};
      internal;
    }
    location = / {
      root ${V3_CURRENT};
      try_files /index.html =404;
    }
    location = /index.html {
      return 301 /;
    }
    location = /favicon.svg {
      root ${V3_CURRENT};
      try_files \$uri =404;
    }
    location ^~ /_astro/ {
      root ${V3_CURRENT};
      add_header Cache-Control "public, max-age=31536000, immutable";
      try_files \$uri =404;
    }
    location ~ ^/(notes|projects|lab|about|infrastructure|changelog)(/|$) {
      root ${V3_CURRENT};
      try_files \$uri \$uri/ =404;
    }
    location = /math { return 301 /math/; }
    location = /mailtrack { return 301 /mailtrack/; }
    location /mailtrack/ { proxy_pass http://127.0.0.1:18765/; }
    location ^~ /tarot-api/ { proxy_pass http://127.0.0.1:18765/; }
    location = /mathnotes/scan {
      if (\$request_method != POST) { return 405; }
      proxy_pass http://127.0.0.1:18765/scan;
    }
    location = /monitor { return 301 /monitor/; }
    location /monitor/ { proxy_pass http://127.0.0.1:18765/; }
    location / { try_files \$uri \$uri/ =404; }
  }
}
EOF

cp "${TMP_DIR}/nginx-v2.conf" "${TMP_DIR}/active.conf"
nginx -t -c "${TMP_DIR}/active.conf"
nginx -c "${TMP_DIR}/active.conf"
sleep 0.5
NGINX_PID="$(cat "${TMP_DIR}/nginx.pid")"

# Verify V2 initial state
[ "$(curl -s http://127.0.0.1:18080/)" = "V2_HOMEPAGE" ]

# 4. Cutover to V3 candidate config
cp "${TMP_DIR}/nginx-v3.conf" "${TMP_DIR}/active.conf"
nginx -t -c "${TMP_DIR}/active.conf"
nginx -s reload -c "${TMP_DIR}/active.conf"
sleep 0.5

assert_code() {
  local url="$1" expected="$2" host="${3:-kingvamp.asia}"
  local code
  code="$(curl -s -o /dev/null -w "%{http_code}" -H "Host: ${host}" "${url}")"
  if [ "${code}" != "${expected}" ]; then
    echo "FAIL ${url} (Host: ${host}): expected ${expected}, got ${code}"
    exit 1
  fi
}

# V3 routes & canonical redirects
assert_code "http://127.0.0.1:18080/" "200"
assert_code "http://127.0.0.1:18080/index.html" "301"
assert_code "http://127.0.0.1:18080/notes/" "200"
assert_code "http://127.0.0.1:18080/projects/" "200"
assert_code "http://127.0.0.1:18080/projects/kingvamp-site-v3/" "200"
assert_code "http://127.0.0.1:18080/lab/" "200"
assert_code "http://127.0.0.1:18080/about/" "200"
assert_code "http://127.0.0.1:18080/infrastructure/" "200"
assert_code "http://127.0.0.1:18080/changelog/" "200"
assert_code "http://127.0.0.1:18080/favicon.svg" "200"
assert_code "http://127.0.0.1:18080/archive-not-found/" "404"
assert_code "http://127.0.0.1:18080/nonexistent-check/" "404"

# Verify every _astro/*.css asset
for css in "${V3_CURRENT}/_astro/"*.css; do
  base="$(basename "${css}")"
  assert_code "http://127.0.0.1:18080/_astro/${base}" "200"
done

# Verify legacy boundaries preserved
assert_code "http://127.0.0.1:18080/math/" "200"
assert_code "http://127.0.0.1:18080/mathnotes/catalog.js" "200"
assert_code "http://127.0.0.1:18080/mathnotes/scan" "405"
assert_code "http://127.0.0.1:18080/tarot/" "200"
assert_code "http://127.0.0.1:18080/tarot-api/ping" "200"
assert_code "http://127.0.0.1:18080/content/wyse-telemetry.json" "200"
assert_code "http://127.0.0.1:18080/admin/" "200"
assert_code "http://127.0.0.1:18080/library/" "200"
assert_code "http://127.0.0.1:18080/ics_admin/" "200"
assert_code "http://127.0.0.1:18080/mailtrack/" "200"
assert_code "http://127.0.0.1:18080/monitor/" "200"
assert_code "http://127.0.0.1:18080/test/typeofpsnlty/" "200"
assert_code "http://127.0.0.1:18080/" "200" "ent.kingvamp.asia"

# 5. Simulate first-release rollback to V2
cp "${TMP_DIR}/nginx-v2.conf" "${TMP_DIR}/active.conf"
nginx -t -c "${TMP_DIR}/active.conf"
nginx -s reload -c "${TMP_DIR}/active.conf"
sleep 0.5
[ "$(curl -s http://127.0.0.1:18080/)" = "V2_HOMEPAGE" ]
assert_code "http://127.0.0.1:18080/math/" "200"

echo "Real isolated Nginx rehearsal + V2-to-V3 cutover + rollback PASSED."
