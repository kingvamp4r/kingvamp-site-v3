# Kingvamp.asia v3 — Sanitized Route Compatibility Matrix (WP5)

> **Baseline**: Clean production build of `kingvamp4r/kingvamp-site-v3` (`trailingSlash: 'always'`).
> **Important**: Repository documentation does **not** prove exhaustiveness of live host routes. Items marked `Documented Assumption` require authorized read-only production host inspection before cutover.

---

## 1. V3 Native Static Routes (Verified in Repository `dist/`)

| Route | Producer / Artifact | Expected Status | Confidence Level | Notes |
|---|---|---|---|---|
| `/` | `src/pages/index.astro` → `dist/index.html` | `200 OK` | **Verified (Repo Build)** | 7-zone Editorial Archive homepage + scoped legacy hash shim (`#/...`) |
| `/notes/` | `src/pages/notes/index.astro` | `200 OK` | **Verified (Repo Build)** | Notes catalogue (currently honest empty state: 0 public notes) |
| `/projects/` | `src/pages/projects/index.astro` | `200 OK` | **Verified (Repo Build)** | Projects grid catalogue (currently 1 approved entry: `P-0001`) |
| `/projects/kingvamp-site-v3/` | `src/content/projects/kingvamp-site-v3.md` | `200 OK` | **Verified (Repo Build)** | Approved founding project `P-0001` (provisional RC date `2026-12-10`) |
| `/lab/` | `src/pages/lab/index.astro` | `200 OK` | **Verified (Repo Build)** | Public tool registry (`L-0001..L-0006`, `L-0008`; excludes `L-0007`) |
| `/lab/<slug>/` | `src/pages/lab/[slug].astro` | `200 OK` | **Verified (Repo Build)** | 7 tool detail pages (`resume-builder`, `kv-workspace`, `poem-index`, `hitman-wiki`, `cumcm-workflow`, `exif-editor`, `kingvamp-site-mcp`) |
| `/about/` | `src/pages/about/index.astro` | `200 OK` | **Verified (Repo Build)** | Owner-approved `ER-001` structured About (`Lucian Liu`) |
| `/infrastructure/` | `src/pages/infrastructure/index.astro` | `200 OK` | **Verified (Repo Build)** | Sanitized public service links; status explicitly `未监测` |
| `/changelog/` | `src/pages/changelog/index.astro` | `200 OK` | **Verified (Repo Build)** | Real release history `v3.0-wp1..v3.0-wp4` |
| `/404.html` | `src/pages/404.astro` | `404 Not Found` | **Verified (Repo Build)** | Unknown paths & `/gallery/`, `/museum/`, `/design-specimen/` return HTTP 404 |

---

## 2. Legacy Hash Routes (Handled Client-Side on `/` Only)

| Legacy Fragment | Target Canonical Route | Confidence Level | Notes |
|---|---|---|---|
| `#/` | `/` | **Verified (Repo Build)** | Normalized via `history.replaceState` |
| `#/notes` | `/notes/` | **Verified (Repo Build)** | Static map |
| `#/tools` | `/lab/` | **Verified (Repo Build)** | Static map |
| `#/services` | `/infrastructure/` | **Verified (Repo Build)** | Static map |
| `#/about` | `/about/` | **Verified (Repo Build)** | Static map |
| `#/notes/note-01..03`, unknown `#/notes/...` | `/archive-not-found/` (`404`) | **Verified (Repo Build)** | Retired PR #1 placeholders & unknown slugs resolve to HTTP 404 (`DEC-004`) |
| Ordinary anchors (`#foreword`, `#recent`, `#sections`) | Same page anchor | **Verified (Repo Build)** | Untouched by compatibility shim |

---

## 3. Preserved Host Boundaries & External Applications

> **Warning**: Astro `dist/` does NOT generate files under these prefixes. Preserving them on live production depends on **reverse proxy / web server location precedence** that has NOT yet been inspected live.

| Path / Origin | Assumed Function | Assumed Auth / Exposure | Collision Risk with `dist/` | Confidence Level |
|---|---|---|---|---|
| `/math/` | MathReader static frontend | Public preserved | **Low** (absent from `dist/`) | **Documented Assumption** (needs live Nginx check) |
| `/mathnotes/` | Course PDF catalogue | Public preserved | **Low** (absent from `dist/`) | **Documented Assumption** (needs live Nginx check) |
| `/tarot/` | Interactive tarot frontend | Public preserved | **Low** (absent from `dist/`) | **Documented Assumption** (needs live Nginx check) |
| `https://ent.kingvamp.asia/` | Independent virtual host | Public preserved | **None** (separate vhost/domain) | **Documented Assumption** (needs live Nginx vhost check) |
| `/test/typeofpsnlty/` (`L-0007`) | Preserved legacy app | Compatibility-preserved (not in public UI) | **Low** (absent from `dist/`) | **Documented Assumption** (needs live Nginx & auth check) |
| `/content/` | Existing data prefix | Compatibility-preserved | **Low** (absent from `dist/`) | **Documented Assumption** (must verify proxy precedence) |
| `/api/` | Backend API prefix | Backend proxy | **Low** (absent from `dist/`) | **Documented Assumption** (must verify proxy precedence) |
| `/ics_admin/`, `/mailtrack/`, `/monitor/` | Internal admin / monitoring | **Assumed Protected / Private** | **Critical if misconfigured** — must NOT match catch-all SPA rewrite or lose auth | **Documented Assumption** (MUST verify live auth & Nginx precedence) |
| `/tools/<slug>/` | Future v3 static tool mount | Public when staged & approved | Currently empty (`public/tools/` absent) | **Planned Boundary** (requires WP5 staging authorization) |

---

## 4. Authorized Read-Only Production Inspection Request (Not Executed)

Before any production cutover, Owner authorization is requested to run **strictly read-only** inspection on the production host (zero writes, zero restarts, zero secret dumps):

1. Inspect web server / reverse proxy configuration (`nginx -T` sanitized for `server_name`, `root`, `alias`, `location` precedence, and `auth_basic`/proxy auth rules — omitting any credentials/tokens).
2. List live static site root & parent directory permissions (`ls -ld` / `df -h` / `readlink -f` to verify whether atomic symlink switching is supported).
3. List `/opt/kingvamp-site-v2/v2/lab/` top-level filenames (`ls -la` read-only) to confirm actual static vs backend dependencies (`exif-editor`, `resume-builder`, etc.).
4. Read-only HTTP status baseline check against public/preserved endpoints (`HEAD` requests only; zero mutations).
