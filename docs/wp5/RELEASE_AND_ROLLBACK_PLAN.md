# Kingvamp.asia v3 — Release & Rollback Plan (WP5)

> **Status**: Repository-side readiness & isolated verification **COMPLETE**.
> **Production Deployment Authorization**: **NOT AUTHORIZED**. Live host configuration, reverse proxy precedence, backup targets, and atomic symlink support remain unverified assumptions until separate read-only inspection is authorized.

---

## 1. Release-Time Prerequisites (Blocking Before Go-Live)

1. **Stacked PR Integration Order (Preserve Commit Ancestry)**:
   Integrate strictly in stack order from bottom to top while **preserving commit ancestry** (e.g., regular merge commits or fast-forward/rebase in stack order):
   `main` ← PR #1 (`feat/astro-monograph-spa`) ← PR #2 (`feat/wp1-architecture-foundation`) ← PR #3 (`feat/wp2-design-system`) ← PR #4 (`feat/wp3-homepage-catalogue`) ← PR #5 (`feat/wp4-archive-contracts`) ← PR #6 (`feat/wp4-closeout`) ← PR #7 (`feat/wp5-production-readiness`).
   > **Warning against sequential squash merges**: Do **not** assume sequential GitHub squash merges preserve clean downstream diffs. Squash-merging PR #`k` creates a new commit SHA outside PR #`k+1`'s ancestry, causing downstream PRs to show stale base diffs or conflicts unless each remaining branch is explicitly retargeted and rebased (`--onto`) after each squash.
2. **Provisional Date Replacement (`P-0001`)**: Replace `publishedAt: "2026-12-10"` in `src/content/projects/kingvamp-site-v3.md` with the actual first public release date under explicit Owner authorization (`DEC-013`).
3. **Authorized Read-Only Host Inspection** (see [READONLY_INSPECTION_PLAN.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/wp5/READONLY_INSPECTION_PLAN.md) and [ROUTE_MATRIX.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/wp5/ROUTE_MATRIX.md)):
   - Verify Nginx/proxy `location` precedence for `/math/`, `/mathnotes/`, `/tarot/`, `/api/`, `/content/`, `/test/typeofpsnlty/`.
   - Verify HTTP auth / network isolation on `/ics_admin/`, `/mailtrack/`, `/monitor/`.
   - Verify POSIX filesystem & Nginx symlink prerequisites before assuming atomic symlink switching.

---

## 2. Backup Requirements

Before touching any live directory on the target host:
1. Snapshot the existing live static site directory (`tar` / immutable copy with SHA-256 digest) to an off-root backup path.
2. Back up active web server / reverse proxy configuration files outside public web roots (excluding secrets from PRs).
3. Verify free disk space exceeds `3x` the new `dist/` artifact size plus backup archive.

---

## 3. Preflight Checks

Run against the exact release commit with locked dependencies (`npm ci`):
- `npm run validate:content`
- `npm run test:contracts && npm run test:wp5`
- `npm run build && npm run verify:dist && npm run measure:assets`
- `npm run manifest:dist` (record SHA-256 of every file in `dist/`)
- `npm run test:prod && npm run test:wp5:acceptance`

---

## 4. Deployment Procedure (Requires Separate Owner Authorization)

1. Verify current production SHA / backup artifact is stored and readable.
2. Transfer verified `dist/` (and only separately approved `public/tools/` static packages if staged by `scripts/stage-tools.mjs --write --authorize-write`) into a **new versioned directory** (e.g., `releases/<release-id>/`), never overwriting live service roots directly and never running `rsync --delete` against shared roots.
3. Verify SHA-256 checksums on the target versioned directory match `npm run manifest:dist`.
4. **Switch active web root via tested temporary-symlink + atomic `rename()`**:
   - **Atomicity Note**: `ln -sfn` itself is **not** unconditionally atomic (on many implementations it `unlink()`s and recreates the link, leaving a tiny race window).
   - **Verified Atomic Pattern**: Create a temporary symlink on the **same POSIX filesystem** as the target pointer and replace it atomically via `rename(2)`:
     ```sh
     ln -s "releases/${RELEASE_ID}" "${WEB_ROOT_PARENT}/.current.tmp.$$"
     mv -Tf "${WEB_ROOT_PARENT}/.current.tmp.$$" "${WEB_ROOT_CURRENT}"
     ```
     (Or equivalent `fs.symlinkSync` + `fs.renameSync` verified in `tests/wp5-rollback.test.mjs`).
   - **Prerequisites (must be verified in Read-Only Inspection before use)**:
     1. `${WEB_ROOT_PARENT}/.current.tmp.$$` and `${WEB_ROOT_CURRENT}` reside on the **same mounted POSIX filesystem** (so `rename(2)` is atomic and `mv -T` / GNU `mv` or Python/Node `os.rename` is available).
     2. Web server (`nginx`) permits symlink traversal (`disable_symlinks off;` — default, **not** `disable_symlinks on`) and resolves `root` cleanly (or reloads gracefully if `$realpath_root` caching applies).
   - Reload web server only after `nginx -t` syntax pass if config changed.

---

## 5. Post-Deployment Smoke & Stop/Rollback Criteria

### Immediate Read-Only Post-Deploy Checks
- HTTP `200` on `/`, `/notes/`, `/projects/`, `/projects/kingvamp-site-v3/`, `/lab/`, `/about/`, `/infrastructure/`, `/changelog/`
- HTTP `404` on `/nonexistent-check/` (confirming zero catch-all SPA rewrite)
- Preserved apps (`/math/`, `/mathnotes/`, `/tarot/`, `/api/...`) still resolve to original handlers
- Protected boundaries (`/ics_admin/`, `/mailtrack/`, `/monitor/`) preserve `401`/`403` authentication requirements
- `Paper` / `Noir` assets & KaTeX styles load with zero 404/500 responses

### Stop & Rollback Triggers
Immediately abort rollout and revert if ANY of the following occur:
1. Main navigation, `/projects/kingvamp-site-v3/`, or CSS fails to load.
2. Any preserved service (`/math/`, `/mathnotes/`, `/tarot/`, `/api/`, `ent.kingvamp.asia`) returns unexpected 404/500 or is shadowed by Astro routes.
3. Any protected endpoint (`/ics_admin/`, `/mailtrack/`, `/monitor/`) loses authentication enforcement.
4. Any unexpected fixture, draft, or unapproved PII appears in public responses.

### Rollback Procedure
1. Repoint active static site root back to the pre-deploy verified backup / previous `releases/<prev-id>/` directory using the same temporary-symlink + atomic `rename()` pattern (`ln -s ... .current.tmp.$$ && mv -Tf .current.tmp.$$ current`).
2. If reverse proxy config was altered, restore pre-deploy proxy config backup, run `nginx -t`, and reload.
3. Re-run read-only HTTP status checks across `/`, preserved apps, and auth boundaries; report exact rollback outcome to Owner.
