# Kingvamp.asia v3 — First-Release Cutover, PR Integration & Final Checklist

- **Status**: **PLAN ONLY — NOT EXECUTED** (Release Freeze)
- **Prerequisite**: Explicit separate Owner authorization for (a) PR stack integration and (b) live deployment.

---

## 1. Authentication & Exposure Assessment (Gate A Findings)

| Endpoint | `HEAD` | `GET` | Observed Boundary | Owner Action Needed |
|---|---|---|---|---|
| `/ics_admin/` | `200` | `200` | Static `index.html` (`8263` B), no Nginx `auth_basic` or Cloudflare Access redirect | Confirm whether app-level auth exists or add Cloudflare Access / Nginx auth |
| `/mailtrack/` | `501` | `200` | Python `BaseHTTPRequestHandler` (`HEAD` unsupported); `GET` returns `200` without Nginx/CF Access redirect | Confirm intended exposure or restrict via Cloudflare Access |
| `/monitor/` | `501` | `200` | `HEAD` unsupported; `GET` returns `200` without Nginx/CF Access redirect | Confirm intended exposure or restrict via Cloudflare Access |
| `/content/` | `403` | `403` (dir) | Directory listing off; individual files (`wyse-telemetry.json`, `infrastructure-status.json`) remain directly readable | Preserved as-is; V3 does not link or depend on them |
| `/mathnotes/` | `403` | `403` (dir) | Directory listing off; `catalog.js`, course PDFs, and `POST /mathnotes/scan` active | Preserved as-is |

---

## 2. First V2-to-V3 Cutover & Rollback Runbook (No Prior V3 Release Assumed)

### 2.1 Pre-Cutover Backups (Do NOT Delete Existing Backups)
1. Check `/dev/mmcblk1p2` free space (`df -h /var/www`; baseline `816M` free).
2. Create off-web-root backup of V2 entry point & Nginx config:
   ```sh
   mkdir -p /var/www/kingvamp-backups/v2-pre-v3
   cp -a /var/www/kingvamp/index.html /var/www/kingvamp-backups/v2-pre-v3/index.html
   sudo cp -a /etc/nginx/sites-available/kingvamp /var/www/kingvamp-backups/v2-pre-v3/nginx-kingvamp.conf
   sha256sum /var/www/kingvamp-backups/v2-pre-v3/*
   ```

### 2.2 Immutable V3 Staging & Atomic Pointer Switch
1. Stage verified `dist/` into `/var/www/kingvamp-v3/releases/<release-id>/` and verify every file against `ARTIFACT_MANIFEST.json` SHA-256 checksums.
2. Switch `/var/www/kingvamp-v3/current` atomically on the same `ext4` filesystem:
   ```sh
   ln -s "/var/www/kingvamp-v3/releases/<release-id>" /var/www/kingvamp-v3/.current.tmp.$$
   mv -Tf /var/www/kingvamp-v3/.current.tmp.$$ /var/www/kingvamp-v3/current
   ```
3. Apply [NGINX_CANDIDATE_DIFF.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/wp5/NGINX_CANDIDATE_DIFF.md) to `/etc/nginx/sites-available/kingvamp`, run `sudo nginx -t`, and reload Nginx (`sudo systemctl reload nginx`).

### 2.3 Post-Cutover Smoke Tests
- `GET` `200` on `/`, `/notes/`, `/projects/`, `/projects/kingvamp-site-v3/`, `/lab/`, `/about/`, `/infrastructure/`, `/changelog/`
- `GET` `404` on `/nonexistent-v3-check/`
- `GET` `200` on `/math/`, `/tarot/`, `/test/typeofpsnlty/`, `/mailtrack/`, `/monitor/`

### 2.4 Exact First-Release Rollback (Restoring V2 Routing)
1. Restore `/etc/nginx/sites-available/kingvamp` from `/var/www/kingvamp-backups/v2-pre-v3/nginx-kingvamp.conf`.
2. Run `sudo nginx -t && sudo systemctl reload nginx`.
3. Verify `https://kingvamp.asia/` serves V2 `index.html` (`200`) and all legacy routes remain intact.

---

## 3. Stacked PR Integration Sequence (`#1 -> #8`)

All 8 PRs are `MERGEABLE` on `origin/main` (`96dfb2c5f5a3c213ad6bb56e333e59d5c1a081d1`).
- Integrate strictly in order `#1 -> #2 -> #3 -> #4 -> #5 -> #6 -> #7 -> #8` using **regular merge commits or fast-forward** (preserving commit ancestry).
- Do **not** use sequential squash merges without rebasing/retargeting downstream branches.
- Required CI check on each PR: `CI (WP1 Validation & Smoke Tests) / verify`.

---

## 4. Final Release Candidate Checklist (Clean Source Provenance)

1. Confirm and set actual first public `publishedAt` date on `P-0001` (`src/content/projects/kingvamp-site-v3.md`) under Owner authorization.
2. Run `npm ci` and fresh `npm audit --json`.
3. Run `npm run validate:content`, `npm run test:contracts`, `npm run test:wp5`.
4. Run `npm run build`, `npm run verify:dist`, `npm run measure:assets`, `npm run test:prod`, `npm run test:wp5:acceptance`.
5. Generate final SHA-256 `ARTIFACT_MANIFEST.json` from the **clean integrated commit** (`sourceRevision.dirty: false`) and package immutable release tarball outside the tracked source tree.
