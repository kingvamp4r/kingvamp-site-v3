# WP2 — Editorial Archive Design System Evidence Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Branch**: `feat/wp2-design-system` (stacked on `feat/wp1-architecture-foundation` `e114c39`)
- **Environment**: macOS arm64, Node `v24.11.0`, npm `11.6.1`, Astro `5.18.2`, Playwright `1.65.1`, `@axe-core/playwright` `4.14.1`
- **Browsers Verified**: `chromium 159.0.8154.6`, `firefox 159.0`, `webkit 27.2`
- **Owner Visual Sign-off**: **PENDING** (awaiting Owner visual review of Paper/Noir specimens & font decisions)

## 1. Automated & Browser Verification Matrix

| Check | Command | Scope & Outcome |
|---|---|---|
| Content & Alias Validation | `npm run validate:content` | **PASS** — 4 Markdown files checked recursively via `yaml` `2.9.1`, 3 public IDs, 8 unique note hash keys, zero collisions or canary leaks |
| Clean Production Build & Dist Check | `npm run build && npm run verify:dist` | **PASS** — `astro check` 0 errors/warnings/hints; `15` HTML pages built; zero fixtures, placeholders, specimen, or drafts in `dist/` |
| Production Hash Compat Smoke | `npm run test:prod` | **PASS** (2/2) — core routes 200 with empty states; `/design-specimen/` returns 404; retired `note-01` and unpublished fixture hashes route cleanly to HTTP 404 |
| Fixture Build & Dist Check | `PUBLIC_INCLUDE_FIXTURES=1 npm run build:fixtures && PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | **PASS** — `19` HTML pages built (incl. `/design-specimen/`, `/notes/*`, `/projects/*`); static KaTeX verified; draft `N-9999` excluded |
| Cross-Browser WP1+WP2 & WCAG 2.2 AA | `WP2_EVIDENCE_DIR=docs/evidence/wp2/screenshots PLAYWRIGHT_ALL_BROWSERS=1 npx playwright test tests/smoke.spec.mjs tests/wp2-design-system.spec.mjs` | **PASS** (33/33 across Chromium, Firefox, WebKit) — zero Axe WCAG 2.2 AA violations in Paper & Noir; keyboard Tab/Enter/Space & mobile `<details>` menu verified; 320–1920px reflow + wordmark clipping checks; `200% root-font scaling` (`font-size: 200%`), `640px` 2× viewport, and Chromium `CSS zoom: 2` passed; JS-disabled readability verified (true OS/browser shortcut zoom remains a manual check) |
| Asset & Font Transfer Budget | `npm run measure:assets` | **PASS** — Homepage HTML+CSS+JS compressed: `14.58 KiB` (clean) / `15.03 KiB` (fixtures) vs `150 KiB` budget (`0` JS bundles) |
| Field Performance (LCP/INP/CLS) / Lighthouse | — | **NOT RUN** — requires live deployed/field telemetry (deferred beyond WP2) |

## 2. Font & Asset Measurements

- **System & Brand Fonts**: WP2 uses zero third-party font CDN requests and zero unverified CJK font binaries (`--font-brand`, `--font-reading`, `--font-ui`, `--font-mono` fall back gracefully to local system serif/sans/mono stacks).
- **KaTeX Self-Hosted Math Fonts** (`dist/_astro/KaTeX_*`, licensed MIT via `katex@0.16.22`):
  - `59` font files total (`1,072,948` bytes across `.woff2`/`.woff`/`.ttf`; `.woff2` subset loaded by modern browsers totals `256,168` bytes / `250.16 KiB` uncompressed, loaded only on demand by CSS `@font-face` when KaTeX classes render).
- **Homepage Compressed Payload**:
  - Clean production `index.html`: `8,426` raw (`3,105` B gzip)
  - Shared CSS bundle: `47,356` raw (`11,825` B gzip)
  - External JS bundles: `0` files (`0` B)
  - Total initial compressed homepage payload: **`14.58 KiB`** (clean) / **`15.03 KiB`** (fixtures).

## 3. Screenshot Index (`docs/evidence/wp2/screenshots/`)

- **Homepage (`/`)**: `home-{390,768,1440}-{paper,noir}.png`
- **Long Math Note (`/notes/sample-katex-theorem/`)**: `note-math-{390,1440}-{paper,noir}.png`
- **Notes Catalogue (`/notes/`)**: `catalogue-notes-{390,1440}-{paper,noir}.png`
- **Design Specimen (`/design-specimen/`)**: `specimen-{390,768,1440}-{paper,noir}.png`
