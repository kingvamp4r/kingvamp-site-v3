# Kingvamp.asia v3 — Controlled Framework Security Upgrade Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Upgrade Branch**: `chore/upgrade-astro-v7` (stacked on PR #7 `feat/wp5-production-readiness` @ `af81a804617c5485a6b7f7e7650fb09e047bbea5`)
- **Verified Source Commit**: `648f97fe8074f6d301edea48dba6d3e277839988`
- **Updated Lockfile SHA-256**: `8f26a09639d6a9b3d602de0e3fed40323f275237f27f1d261ec09942b1110432`
- **Toolchain**: Node `v24.11.0`, npm `11.6.1` (`astro@7.4.14` requires `node >= 22.23.4`)

---

## 1. Dependency Versions Before & After

| Package | Role | Before (`af81a80`) | After (`648f97f`) | Notes |
|---|---|---|---|---|
| `astro` | Core SSG framework | `^5.16.0` (`5.18.2` locked) | `^7.4.14` | Staged `5.18.2 -> 6.x -> 7.4.14` |
| `@astrojs/check` | Type & template diagnostics | `^0.9.5` | `^0.9.12` | Compatible with Astro 7 |
| `@astrojs/markdown-remark` | Unified remark/rehype Markdown processor | *(implicit in Astro 5)* | `^7.3.10` | Explicit dependency required in Astro 7 for `remarkPlugins` / `rehypePlugins` |
| `katex` | Static math typesetting | `^0.16.22` | `^0.16.22` | Retained (`rehype-katex@7.0.1` pins `katex: ^0.16.0`) |
| `rehype-katex` | Rehype KaTeX plugin | `^7.0.1` | `^7.0.1` | Latest upstream version |
| `remark-math` | Remark math parser | `^6.0.0` | `^6.0.0` | Latest upstream version |
| `typescript` | Language toolchain | `^5.8.2` | `^5.8.2` | Passes `astro check` (`0` errors) |
| `yaml` | Content validation YAML parser | `2.9.1` | `2.9.1` | Unchanged |

### Lockfile Diff Summary (`af81a80..648f97f`)
- `package.json`: `+3 / -2` dependency range updates (`astro`, `@astrojs/check`, `@astrojs/markdown-remark`).
- `package-lock.json`: `2440 insertions(+), 1853 deletions(-)` (exact diff across `package.json` + `package-lock.json`: `2442 insertions(+), 1855 deletions(-)`).

---

## 2. Migration Changes

1. **Content Collections & Zod 4 (`src/content.config.ts`)**:
   - Updated Zod import from `astro:content` to `astro/zod` (`import { z } from 'astro/zod'`).
   - Updated `validateEntryContracts` issue reporting for Zod 4 (`z.core.$RefinementCtx` and `code: 'custom'`).
   - Preserved all archive schemas, ID band checks (`FIXTURE_ID_MIN = 9000`), date checks, URL safety contracts, and `glob` loaders untouched.
2. **Markdown Unified Pipeline (`astro.config.mjs`)**:
   - Installed `@astrojs/markdown-remark@^7.3.10` and migrated `markdown.remarkPlugins` / `markdown.rehypePlugins` into `markdown.processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex, rehypeScrollableRegions] })`, eliminating Astro 7 deprecation warnings while preserving `remark-math`, `rehype-katex`, and `rehypeScrollableRegions` (`pre` & `.katex-display` keyboard accessibility regions).

---

## 3. Security Audit Dispositions (`npm audit --json`)

| Severity | Before (`5.18.2`) | After (`7.4.14`) | Change |
|---|---:|---:|---|
| **Critical** | `1` (`astro`) | **`0`** | **RESOLVED** |
| **High** | `3` (`sharp`, `zod`, `zod-to-ts`) | **`0`** | **RESOLVED** |
| **Moderate** | `3` (`css-what`, `css-select`, `svgo`) | `4` (`astro` audit rollup, `css-what`, `css-select`, `svgo`) | Build-time `svgo` chain |
| **Low** | `5` (`esbuild`, `katex`, `micromark-extension-math`, `remark-math`, `rehype-katex`) | `4` (`katex`, `micromark-extension-math`, `remark-math`, `rehype-katex`) | `esbuild` **RESOLVED** |
| **Total** | `12` | `8` | All Critical/High cleared |

### Remaining Findings (0 Critical, 0 High)

1. **`css-what` (`2.0.0 - 8.0.0`, Moderate) via `astro -> svgo -> css-select -> css-what`**
   - **Advisories**: `GHSA-4x64-245j-54h4`, `GHSA-2xp8-p559-r942`, `GHSA-9j36-46c5-8qff` (ReDoS in `css-what`).
   - **Remediation Constraint**: `npm audit` suggests downgrading `astro` to `5.15.9` (which re-introduces Critical/High advisories); upstream `css-select` pins `css-what < 9.0.0`.
   - **Applicability & Residual Risk**: `svgo` runs only at build time on repository-committed SVG assets (`output: 'static'`, zero `svgo`/`css-what` runtime execution). Residual risk on trusted repository SVGs is low, awaiting upstream `svgo`/`css-select` major release.
2. **`katex` (`0.11.0 - 0.18.1`, Low) via `rehype-katex@7.0.1` & `remark-math@6.0.0 -> micromark-extension-math@3.1.0`**
   - **Advisory**: `GHSA-238p-pmpm-9mq7`.
   - **Remediation Constraint**: `katex@0.19.1` is a breaking major outside `rehype-katex@7.0.1`'s `"katex": "^0.16.0"` dependency range (`npm audit` alternative downgrades `remark-math@3.0.1` / `rehype-katex@1.2.0`, breaking unified 11 compatibility).
   - **Applicability & Residual Risk**: Exploit requires pre-existing prototype pollution combined with untrusted `trust` usage; all Markdown/LaTeX is static repository content built with `output: 'static'`. Residual risk remains documented for Owner awareness.

---

## 4. Verification & Regression Results

| Check | Result | Observed Output |
|---|---|---|
| `npm run validate:content` | **PASS** | `10` content files, `1` production public ID (`P-0001`), `8` fixture IDs, `16` unique note hash keys |
| `npm run test:contracts` | **PASS** | `12/12` passed (`tests/wp4-contracts.test.mjs`, `tests/wp4-closeout.test.mjs`) |
| `npm run test:wp5` | **PASS** | `4/4` passed (`tests/wp5-migration.test.mjs`, `tests/wp5-release-rehearsal.test.mjs`) |
| `npm run build` | **PASS** | `astro check` (`58` files): `0` errors, `0` warnings, `0` hints; `16` pages built in `589 ms` (`907 ms` on final restore) |
| `npm run verify:dist` | **PASS** | `16` HTML pages verified, `1` production public entry |
| `npm run test:prod` | **PASS** | `3 passed, 2 skipped` (optional screenshot cases skipped with env vars unset) |
| `npm run test:wp5:acceptance` | **PASS** | `3 passed` (route precedence, 401 boundaries, real 404, keyboard, zoom, Axe WCAG 2.2 AA) |
| `PUBLIC_INCLUDE_FIXTURES=1 npm run build:fixtures && PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | **PASS** | `astro check`: `0` errors, `0` warnings, `0` hints; `25` HTML pages built in `815 ms` |
| `PLAYWRIGHT_ALL_BROWSERS=1 npm run test:browser -- --workers=2` | **PASS** | `57 passed, 9 skipped` across Chromium, Firefox, and WebKit (1 initial 4-worker Firefox Axe IPC error did not reproduce at `--workers=2`) |

### Asset Budget & Lab Performance Comparison

- **Clean Homepage Compressed Payload (`npm run measure:assets`)**:
  - Before (`astro@5.18.2`): `16792` B (`16.40 KiB`) — HTML `10917` raw / `3998` gz; CSS `54765` raw / `12794` gz; `jsFiles: []`
  - After (`astro@7.4.14`): **`16708` B (`16.32 KiB`)** (`-84` B; `budgetPassed: true`, limit `150 KiB`) — HTML `10697` raw / `3928` gz; CSS `54179` raw / `12780` gz; `jsFiles: []`
- **Manifest (`docs/wp5/ARTIFACT_MANIFEST.json`)**: `77` clean production files, `1238155` total bytes (`-2967` B vs `1241122` B).
- **5-Run Chromium Lab Medians (`scripts/measure-perf.mjs`)**:
  - `/`: TTFB `0.9 ms`, FCP/LCP `52 ms`, CLS `0`, Load `41.9 ms`, `encodedBodyBytes` `64876`, `totalTransferBytes` `65476`, `syncEventDispatchMs` `0.2 ms`
  - `/projects/kingvamp-site-v3/`: TTFB `0.5 ms`, FCP/LCP `60 ms`, CLS `0`, Load `24.6 ms`, `encodedBodyBytes` `68278`, `totalTransferBytes` `68878`, `syncEventDispatchMs` `0.2 ms`
  - `/notes/sample-katex-theorem/` (fixture build): TTFB `0.5 ms`, FCP/LCP `68 ms`, CLS `0`, Load `54 ms`, `encodedBodyBytes` `146906`, `totalTransferBytes` `149006`, `syncEventDispatchMs` `0.2 ms`
- **Visual Parity Check (`docs/evidence/astro7-upgrade/*.png`)**:
  - Full-page Chromium screenshots (`1440x900`, Paper theme) captured before (`astro@5.18.2`) and after (`astro@7.4.14`):
    - `/` (`home-1440-paper.png`): `278431` B (`byteExact=true`)
    - `/projects/kingvamp-site-v3/` (`p0001-1440-paper.png`): `950987` B (`byteExact=true`)
    - `/about/` (`about-1440-paper.png`): `270302` B (`byteExact=true`)

---

## 5. Remaining Blockers (Non-Upgrade Scope)

1. Replace provisional `P-0001` `publishedAt: "2026-12-10"` with the actual first public release date at authorized go-live.
2. Owner authorization required before running read-only host inspection (`docs/wp5/READONLY_INSPECTION_PLAN.md`) on `wyse3040`.
3. Owner review of the 8 remaining Moderate (`svgo`/`css-what`) and Low (`katex` via `rehype-katex`) build-time advisories documented in Section 3.
4. Production deployment remains **NOT AUTHORIZED**.
