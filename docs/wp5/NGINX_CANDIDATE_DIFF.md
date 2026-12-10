# Kingvamp.asia v3 — Sanitized Host-Specific Nginx Candidate & Diff

- **Target File (on `wyse3040`)**: `/etc/nginx/sites-available/kingvamp` (symlinked at `/etc/nginx/sites-enabled/kingvamp`)
- **Isolated Local Nginx Rehearsal**: **`NOT RUN`** (`nginx` binary not installed on local macOS host)
- **Production Status**: **NOT APPLIED** (Release Freeze)

---

## 1. Design Strategy (Shared Root Preservation)

`/var/www/kingvamp` is a shared root containing live legacy applications (`admin/`, `content/`, `ics_admin/`, `library -> /srv/storage/MathReader`, `math/`, `mathnotes/`, `tarot/`, `test/`).

Therefore, the candidate configuration:
1. Keeps `root /var/www/kingvamp;` as the default server root so every existing legacy directory, file (`/content/*.json`, `/mathnotes/*`), and unenumerated legacy path continues to resolve identically.
2. Routes V3 static routes and build assets to the independent versioned release pointer `/var/www/kingvamp-v3/current` using `root /var/www/kingvamp-v3/current;` inside scoped `location` blocks, with custom `error_page 404 /404.html;` served from `/var/www/kingvamp-v3/current`.
3. Preserves every existing redirect (`= /ics_admin`, `= /math`, `= /mailtrack`, `= /monitor`), proxy (`^~ /tarot-api/`, `= /mathnotes/scan`, `/mailtrack/`, `/monitor/`), and the independent `ent.kingvamp.asia` virtual host untouched.

---

## 2. Sanitized Candidate Diff (`/etc/nginx/sites-available/kingvamp`)

```diff
     root /var/www/kingvamp;
 
+    # --- V3 Static Digital Archive (/var/www/kingvamp-v3/current) ---
+    error_page 404 /404.html;
+    location = /404.html {
+        root /var/www/kingvamp-v3/current;
+        internal;
+    }
+
+    location = / {
+        root /var/www/kingvamp-v3/current;
+        try_files /index.html =404;
+    }
+
+    location = /index.html {
+        return 301 /;
+    }
+
+    location = /favicon.svg {
+        root /var/www/kingvamp-v3/current;
+        try_files $uri =404;
+    }
+
+    location ^~ /_astro/ {
+        root /var/www/kingvamp-v3/current;
+        add_header Cache-Control "public, max-age=31536000, immutable";
+        try_files $uri =404;
+    }
+
+    location ~ ^/(notes|projects|lab|about|infrastructure|changelog)(/|$) {
+        root /var/www/kingvamp-v3/current;
+        try_files $uri $uri/ =404;
+    }
+
     location = /math {
         return 301 https://kingvamp.asia/math/;
     }
```

### Verification Notes
- `location = /` matches `https://kingvamp.asia/` exact-match before `location /` and serves `/var/www/kingvamp-v3/current/index.html`.
- Trailing-slash normalization for `/notes`, `/projects`, `/lab`, `/about`, `/infrastructure`, `/changelog` is handled by Nginx `try_files $uri $uri/` (`301` to trailing slash) matching Astro's `trailingSlash: 'always'`.
- Unknown paths fall through to `location / { try_files $uri $uri/ =404; }` on `/var/www/kingvamp` (returning real HTTP `404` rendered by `/404.html`, zero SPA catch-all).
- Preserved prefixes (`/math/`, `/mathnotes/`, `/tarot/`, `/tarot-api/`, `/content/`, `/ics_admin/`, `/admin/`, `/library/`, `/test/`, `/mailtrack/`, `/monitor/`) are completely untouched.
