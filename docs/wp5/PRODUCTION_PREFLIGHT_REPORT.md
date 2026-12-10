# Kingvamp.asia v3 — Final Production Read-Only Preflight Report

- **Owner Authorization Date**: `2026-12-10`
- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Reviewed Baseline**: PR #8 (`chore/upgrade-astro-v7` @ `87afe8b426446f31a3868429a558491325660cd3`, Astro `7.4.14`, PR CI `48506854453` `success`)

---

## 1. Owner Authorization & Scope

- **Authorized**:
  1. Conditional acceptance of the `8` remaining Moderate (`css-what`/`svgo`) and Low (`katex` via `rehype-katex`) advisories, limited strictly to the current static public site and trusted build inputs (`DEC-014`).
  2. Narrowly scoped **read-only** production inspection of Wyse 3040 (`wyse-ts`).
  3. Long-term separation of `kingvamp.asia` (public archive) and `studio.kingvamp.asia` (independent authenticated management app) (`DEC-015`).
- **Strictly NOT Authorized**: Production deployment, file writes, service restarts/reloads, reverse proxy/DNS/TLS/auth changes, PR merging/force-pushing, legacy tool migration, or Studio implementation.

---

## 2. Exact Repository Baseline

- **HEAD**: `87afe8b426446f31a3868429a558491325660cd3` (clean worktree before preflight docs).
- **Locked Stack**: `astro@^7.4.14`, `@astrojs/check@^0.9.12`, `@astrojs/markdown-remark@^7.3.10`, `katex@^0.16.22`, `rehype-katex@^7.0.1`, `remark-math@^6.0.0`, `typescript@^5.8.2`, `yaml@2.9.1`.
- **Open Stacked PRs**: `#1` (`feat/astro-monograph-spa -> main`) through `#8` (`chore/upgrade-astro-v7 -> feat/wp5-production-readiness`).
- **Deployment Automation**: `.github/workflows/ci.yml` runs validation and Playwright checks only; zero automated production deploy triggers exist.

---

## 3. Verified Host Architecture (`wyse3040`)

- **SSH Identity**: `wyse-ts` (`stricthostkeychecking ask`, verified host key), hostname `wyse3040`, `Debian GNU/Linux 13 (trixie)`, kernel `6.12.107+deb13-amd64 x86_64`.
- **Storage & Mounts**:
  - Single root filesystem `/dev/mmcblk1p2` (`ext4`) mounted at `/`, `/var/www`, and `/opt`: `5.8G` total, `4.7G` used, **`816M` available (`86%` used)**.
  - Existing directories: `/var/www/kingvamp` (`kv:kv`, `drwxr-xr-x`), `/var/www/kingvamp.backup-20260928-115845`, `/var/www/kingvamp-backups`.
  - `/var/www/kingvamp` already contains shared subdirectories (`admin/`, `content/`, `ics_admin/`, `math/`, `mathnotes/`, `tarot/`, `test/`), `index.html` (`827` B), and symlink `library -> /srv/storage/MathReader`.
- **Ingress & Web Server**:
  - **Active Ingress**: `cloudflared` (Cloudflare Tunnel terminating external HTTPS/TLS at Cloudflare edge) + `nginx` (`master` + `4` workers listening on `:80`).
  - **Virtual Hosts (`/etc/nginx/sites-available/kingvamp`)**:
    - `ent.kingvamp.asia`: `root /var/www/kingvamp/ent;`, blocks `AGENTS.md`, `README.md`, `/docs/`, `*.md` as `404`, `try_files $uri $uri/ =404`.
    - `kingvamp.asia www.kingvamp.asia _`: `default_server`, `root /var/www/kingvamp;`, `try_files $uri $uri/ =404;` (no SPA catch-all).
    - Proxied/special locations: `= /ics_admin` (`302`), `= /math` (`301`), `= /mailtrack` (`301`) + `/mailtrack/` (`proxy_pass`), `^~ /tarot-api/` (`proxy_pass`), `= /mathnotes/scan` (`POST` `proxy_pass`), `= /monitor` (`301`) + `/monitor/` (`proxy_pass`).

---

## 4. Observed Production Route & Authentication Matrix

| Route / Origin | Observed / Config Handler | HTTP Status (`HEAD`) | Content-Type | Confidence | Notes / Collision Risk |
|---|---|---|---|---|---|
| `https://kingvamp.asia/` | Nginx static `/var/www/kingvamp/index.html` | `200` | `text/html` | **VERIFIED LIVE** | Replaced by V3 `/` |
| `https://kingvamp.asia/math/` | Nginx static `/var/www/kingvamp/math/` | `200` | `text/html` | **VERIFIED LIVE** | Preserved; absent from V3 `dist/` |
| `https://kingvamp.asia/mathnotes/` | Nginx static `/var/www/kingvamp/mathnotes/` | `403` | `text/html` | **VERIFIED LIVE** | Directory listing off; `POST /mathnotes/scan` in Nginx config (**VERIFIED FROM CONFIGURATION**) |
| `https://kingvamp.asia/tarot/` | Nginx static `/var/www/kingvamp/tarot/` | `200` | `text/html` | **VERIFIED LIVE** | Preserved; `/tarot-api/` proxied |
| `https://kingvamp.asia/content/` | Nginx static `/var/www/kingvamp/content/` | `403` | `text/html` | **VERIFIED LIVE** | Directory listing off; preserved |
| `https://kingvamp.asia/api/` | Falls through to `location /` | `404` | `text/html` | **VERIFIED LIVE** | Actual APIs are `/tarot-api/` and `/mathnotes/scan` |
| `https://kingvamp.asia/test/typeofpsnlty/` | Nginx static `/var/www/kingvamp/test/typeofpsnlty/` | `200` | `text/html` | **VERIFIED LIVE** | `L-0007` preserved outside V3 UI |
| `https://kingvamp.asia/ics_admin/` | Nginx static `/var/www/kingvamp/ics_admin/` | `200` | `text/html` | **VERIFIED LIVE** | **Observation**: Returns `200` with no Nginx `auth_basic` (app-level or public UI; left untouched) |
| `https://kingvamp.asia/mailtrack/` | Nginx `proxy_pass` (`:8767`) | `501` | `text/html;charset=utf-8` | **VERIFIED LIVE** | `HEAD` unsupported by Python `BaseHTTPRequestHandler` (service alive, not failed) |
| `https://kingvamp.asia/monitor/` | Nginx `proxy_pass` (`:8765`) | `501` | `text/html;charset=utf-8` | **VERIFIED LIVE** | `HEAD` unsupported by backend handler |
| `https://kingvamp.asia/nonexistent-preflight-check/` | Nginx `try_files $uri $uri/ =404` | `404` | `text/html` | **VERIFIED LIVE** | Confirms zero catch-all rewrite |
| `https://ent.kingvamp.asia/` | Nginx `root /var/www/kingvamp/ent` | `404` | `text/html` | **VERIFIED LIVE** | Separate vhost; no root `index.html` |

---

## 5. Differences from Repository Assumptions

1. **Ingress**: `cloudflared` tunnel terminates external TLS and forwards HTTP to Nginx `:80` (Nginx is not sole ingress).
2. **Shared Root**: `/var/www/kingvamp` is a shared directory holding all legacy sub-apps (`math/`, `mathnotes/`, `tarot/`, `content/`, `ics_admin/`, `admin/`, `library/`, `test/`). Replacing `/var/www/kingvamp` wholesale with a symlink to `dist/` would break preserved apps unless Nginx explicitly routes V3 vs legacy prefixes.
3. **API Prefixes**: Live Nginx proxies `/tarot-api/` and `POST /mathnotes/scan`, not `/api/`.
4. **Disk Headroom**: `/dev/mmcblk1p2` has `816M` free (`86%` used) — sufficient for `1.2 MiB` `dist/` + backup, but requires pruning stale backups.
5. **`/ics_admin/`**: Returns HTTP `200` at Nginx layer (no `401`/`403` `auth_basic` directive in `sites-available/kingvamp`).

---

## 6. Host-Specific Deployment, Backup & Rollback Proposal (Plan Only)

1. **Release Layout (Same `ext4` Filesystem)**:
   - Stage V3 into `/var/www/kingvamp-v3/releases/<release-id>/` and switch `/var/www/kingvamp-v3/current` via temporary symlink + atomic `mv -Tf` (`rename(2)`).
   - Keep `/var/www/kingvamp/` untouched for preserved legacy apps (`math/`, `mathnotes/`, `tarot/`, `content/`, `ics_admin/`, `test/`, `library/`).
   - **Required Nginx Config Diff (at authorized deploy)**: Point V3 static routes (`/`, `/notes/`, `/projects/`, `/lab/`, `/about/`, `/infrastructure/`, `/changelog/`, `/_astro/`, `/404.html`) to `/var/www/kingvamp-v3/current`, while keeping `location` blocks for `/math/`, `/mathnotes/`, `/tarot/`, `/tarot-api/`, `/content/`, `/ics_admin/`, `/admin/`, `/library/`, `/test/`, `/mailtrack/`, `/monitor/` on `/var/www/kingvamp` / existing upstreams.
2. **Backup & Cache Strategy**:
   - Before cutover: `tar -czf /var/www/kingvamp-backups/pre-v3-<date>.tar.gz /var/www/kingvamp/index.html /etc/nginx/sites-available/kingvamp` (verify SHA-256 and `df -h` headroom).
   - Retain the previous `releases/<prev-id>/` directory during cutover window (or serve short HTML `Cache-Control` + immutable `/_astro/*`) so cached HTML never hits missing hashed CSS.
3. **Rollback**:
   - Repoint `/var/www/kingvamp-v3/current` back to `releases/<prev-id>/` via temp-symlink + `mv -Tf`, or restore Nginx config backup + `nginx -t` + reload.

---

## 7. Kingvamp Studio Architectural Boundary (`DEC-015`)

- **Ingress Feasibility**: `cloudflared` + Nginx virtual-host architecture cleanly supports adding an independent `studio.kingvamp.asia` vhost/tunnel route in the future without touching `kingvamp.asia` runtime.
- **Boundary Rules**: Studio remains a separate authenticated app (separate repo/runtime, least-privilege, private drafts outside public repo/builds, no direct live document-root mutation, no arbitrary shell execution). Implementation deferred until after V3 initial release.

---

## 8. Stacked PR Integration Plan

- Integrate `#1 -> #2 -> #3 -> #4 -> #5 -> #6 -> #7 -> #8` strictly in stack order **preserving commit ancestry** (regular merge commits or fast-forward/rebase).
- **Do NOT use sequential GitHub squash merges** without explicitly retargeting and rebasing each remaining downstream branch, as squashing rewrites commit SHAs and breaks downstream diffs.

---

## 9. Final Release Candidate Checklist (Before Go-Live)

The current `docs/wp5/ARTIFACT_MANIFEST.json` has `sourceRevision.dirty: true` (historical verification evidence only). For the actual production release artifact from the final clean integrated commit:
1. Replace provisional `P-0001` `publishedAt: "2026-12-10"` with actual first public release date under Owner authorization.
2. Run `npm ci`, fresh `npm audit`, `npm run validate:content`, `npm run test:contracts`, `npm run test:wp5`.
3. Run clean `npm run build`, `npm run verify:dist`, `npm run measure:assets`, `npm run test:prod`, `npm run test:wp5:acceptance`.
4. Generate final `ARTIFACT_MANIFEST.json` from the clean integrated commit (`sourceRevision.dirty: false`), recording exact commit SHA and `package-lock.json` SHA-256.

---

## 10. Remaining Blockers & Scope Compliance

- **Remaining Blockers**: (1) PR stack integration, (2) P-0001 actual `publishedAt` date, (3) clean-commit final release manifest (`dirty: false`), (4) Owner authorization for live deployment & Nginx route cutover.
- **Scope Compliance**: Zero production writes, zero service restarts/reloads, zero proxy/DNS/TLS/auth edits, zero PR merges/force-pushes, zero legacy tool migrations, and zero Studio implementation performed.
