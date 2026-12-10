# WP5 Production Readiness — Verification & Acceptance Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Branch**: `feat/wp5-production-readiness` (stacked on PR #6 `feat/wp4-closeout` @ `e57eae59b43937fd454cbe8bd983fd562bfe0433`)
- **Production Deployment Authorization**: **NOT AUTHORIZED** (repository-side readiness and isolated verification only)

---

## 1. Gate A–D Deliverables Summary

- **Gate A (Release Candidate & Legacy Inventory)**:
  - Route compatibility matrix & confidence levels: `docs/wp5/ROUTE_MATRIX.md`
  - Legacy tool classification & accession locks (`L-0001..L-0008`): `docs/wp5/LEGACY_TOOL_INVENTORY.md`
  - Narrow read-only production inspection request documented in `docs/wp5/ROUTE_MATRIX.md` §4 (NOT executed).
- **Gate B (Safe Migration Tooling)**:
  - Replaced `scripts/stage-tools.sh` + added `scripts/stage-tools.mjs` (dry-run by default, allowlisted tools only, `--write --authorize-write` gate, isolated temp staging, canonical path containment, symlink rejection, SHA-256 manifest, secret/backup/`service/` exclusions, zero `rsync --delete`).
  - Synthetic migration suite: `tests/wp5-migration.test.mjs` (`3/3` passed).
- **Gate C (Isolated Release Acceptance & Recent-Accessions Fix)**:
  - Fixed misleading `#recent` link in `src/pages/index.astro`: now dynamically targets `/projects/` (`浏览全部作品 →`) when recent accessions only contain `P-0001`, `/notes/` when notes-only, or `#sections` when mixed/empty.
  - Isolated production-like preview server & acceptance suite: `tests/wp5-preview-server.mjs` + `tests/wp5-release-acceptance.spec.mjs` (`3/3` passed against mocked `/math/`, `/mathnotes/`, `/tarot/`, `/api/`, `/content/`, `/test/typeofpsnlty/`, and `401` boundaries on `/ics_admin/`, `/mailtrack/`, `/monitor/`).
- **Gate D (Release & Rollback Plan + Disposable Rehearsal)**:
  - Release & rollback protocol: `docs/wp5/RELEASE_AND_ROLLBACK_PLAN.md`
  - Release candidate artifact manifest: `docs/wp5/ARTIFACT_MANIFEST.json` (`77` clean prod files, `1241122` bytes)
  - Disposable local release & rollback rehearsal test: `tests/wp5-release-rehearsal.test.mjs` (`1/1` passed).

---

## 2. Verification & Test Matrix

| Check | Mode | Result | Observed Output |
| :--- | :--- | :--- | :--- |
| `npm run validate:content` | Workspace | **PASS** | 10 content files, 1 production public ID (`P-0001`), 8 fixture IDs, 16 unique note hash keys |
| `npm run test:contracts` | Synthetic Contracts | **PASS** | `12/12` passed across 2 suites (`tests/wp4-contracts.test.mjs`, `tests/wp4-closeout.test.mjs`) |
| `npm run test:wp5` | WP5 Tooling & Rehearsal | **PASS** | `4/4` passed across 2 suites (`tests/wp5-migration.test.mjs`, `tests/wp5-release-rehearsal.test.mjs`) |
| `npm run build` | Clean Prod | **PASS** | `astro check` (58 files): 0 errors, 0 warnings, 0 hints; `16` HTML pages |
| `npm run verify:dist` | Clean Prod | **PASS** | 16 HTML pages verified, 1 production public entry |
| `npm run measure:assets` | Clean Prod | **PASS** | Homepage compressed `16792` B (`16.4 KiB` <= `150 KiB`; HTML `10917` raw / `3998` gz; CSS `54765` raw / `12794` gz; JS `0` files) |
| `npm run test:prod` | Clean Prod | **PASS** | `3 passed, 2 skipped` (only optional screenshot tasks skipped when env vars unset) |
| `npm run test:wp5:acceptance` | Isolated Preview | **PASS** | `3 passed` (route precedence, 401 auth boundaries, `#recent` link accuracy, keyboard, zoom, reduced-motion, Axe WCAG 2.2 AA) |
| `PUBLIC_INCLUDE_FIXTURES=1 npm run build:fixtures && PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | Fixtures | **PASS** | `astro check` (58 files): 0 errors, 0 warnings, 0 hints; `25` HTML pages; homepage compressed `17862` B (`17.44 KiB`) |
| `PLAYWRIGHT_ALL_BROWSERS=1 npm run test:browser` | Chromium / Firefox / WebKit | **PASS** | `57 passed, 9 skipped` (9 skips = optional screenshot cases when env vars unset) |

---

## 3. Repeatable Lab Performance Measurements

> **Methodology**: Headless Playwright Chromium (`159.0.8154.6`, `1440x900`) over local loopback HTTP server (`1` warmup + `5` runs per route). `lighthouse` CLI is not installed (`NOT RUN`). These are **local laboratory timings** (`interactionLatencyLabProxyMs` is DOM ThemeSwitcher click latency) and **NOT** real-world field Core Web Vitals or field INP.

### Clean Production Candidate (`npm run measure:perf -- --routes /,/projects/kingvamp-site-v3/ --runs 5 --label clean-production`)

| Route | Metric | Median | Min | Max | Variation (Max-Min) |
|---|---|---:|---:|---:|---:|
| `/` (Homepage) | TTFB (ms) | `0.5` | `0.4` | `0.6` | `0.2` |
| `/` (Homepage) | FCP / LCP (ms) | `48` | `44` | `52` | `8` |
| `/` (Homepage) | CLS | `0` | `0` | `0` | `0` |
| `/` (Homepage) | Load (ms) | `39.4` | `8.8` | `42.6` | `33.8` |
| `/` (Homepage) | Encoded Transfer (B) | `65682` | `65682` | `65682` | `0` |
| `/` (Homepage) | Interaction Proxy (ms) | `0.2` | `0.1` | `0.2` | `0.1` |
| `/projects/kingvamp-site-v3/` | TTFB (ms) | `0.4` | `0.4` | `0.5` | `0.1` |
| `/projects/kingvamp-site-v3/` | FCP / LCP (ms) | `64` | `60` | `72` | `12` |
| `/projects/kingvamp-site-v3/` | CLS | `0` | `0` | `0` | `0` |
| `/projects/kingvamp-site-v3/` | Load (ms) | `26.5` | `23.7` | `32.5` | `8.8` |
| `/projects/kingvamp-site-v3/` | Encoded Transfer (B) | `69036` | `69036` | `69036` | `0` |
| `/projects/kingvamp-site-v3/` | Interaction Proxy (ms) | `0.2` | `0.2` | `0.3` | `0.1` |

### Mathematical Fixture Build (Separately Identified Test Build)

| Route | Metric | Median | Min | Max | Variation (Max-Min) |
|---|---|---:|---:|---:|---:|
| `/notes/sample-katex-theorem/` | TTFB (ms) | `0.4` | `0.3` | `0.9` | `0.6` |
| `/notes/sample-katex-theorem/` | FCP / LCP (ms) | `68` | `64` | `72` | `8` |
| `/notes/sample-katex-theorem/` | CLS | `0` | `0` | `0` | `0` |
| `/notes/sample-katex-theorem/` | Load (ms) | `54.6` | `51.1` | `57.6` | `6.5` |
| `/notes/sample-katex-theorem/` | Encoded Transfer (B) | `147670` | `147670` | `147670` | `0` |
| `/notes/sample-katex-theorem/` | Interaction Proxy (ms) | `0.2` | `0.1` | `0.3` | `0.2` |

---

## 4. Dependency Security Audit (`npm audit --json`)

- **Total Advisories**: `12` (`info: 0`, `low: 5`, `moderate: 3`, `high: 3`, `critical: 1`)
  - Direct dependencies reported: `astro` (`critical`), `katex` (`low`), `rehype-katex` (`low`), `remark-math` (`low`)
  - Transitive build-time dependencies reported: `sharp` (`high`), `zod` (`high`), `zod-to-ts` (`high`), `css-select` (`moderate`), `css-what` (`moderate`), `svgo` (`moderate`), `esbuild` (`low`), `micromark-extension-math` (`low`)
- **Context**: `dist/` outputs pure static HTML/CSS/font assets (no Node server runtime in production). Any dependency upgrade must be evaluated in a separate lockfile PR rather than unreviewed auto-bumps.

---

## 5. Remaining Release Blockers & Scope Compliance

1. Replace provisional `P-0001` `publishedAt: "2026-12-10"` with the actual first public release date at authorized go-live.
2. Obtain Owner authorization for read-only live host inspection (Nginx location precedence, auth boundaries, backup root, symlink support).
3. Review dependency security advisories (`astro` / build-time transitive deps) prior to public deployment.
4. Production deployment remains **NOT AUTHORIZED**; zero host mutations, SSH access, live tool transfers, PR merges, Gallery/Museum additions, or Design System changes performed.
