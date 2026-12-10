# WP1 — Architecture Foundation Evidence Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Base Commit**: `e43e5c02b3020e3ec3f02462319822fa1181a9ca` (`feat/astro-monograph-spa`, PR #1)
- **Branch**: `feat/wp1-architecture-foundation`
- **Environment**: macOS arm64, Node `v24.11.0`, npm `11.6.1`, Astro `5.18.2`, Playwright `1.65.1`
- **Verified At**: `2026-12-10 13:29 CST`

## Checks Executed

| Check | Command | Result | Notes |
|---|---|---|---|
| Locked install | `npm ci --registry=https://registry.npmmirror.com` | PASS | 459 baseline packages, then `+101` for `@playwright/test@1.65.1` |
| Content validation | `npm run validate:content` | PASS | 4 content files checked, 3 public IDs, zero sensitive pattern leaks |
| Clean production build | `npm run build && npm run verify:dist` | PASS | `astro check`: 0 errors/warnings/hints; 15 HTML pages built in 670ms; zero fixtures/placeholders/drafts/canary leaks |
| Fixture preview build | `PUBLIC_INCLUDE_FIXTURES=1 npm run build && PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | PASS | 18 HTML pages built in 659ms; KaTeX static HTML verified; draft `N-9999` excluded |
| Browser smoke (Chromium) | `CAPTURE_EVIDENCE_DIR=docs/evidence/wp1/screenshots npm run test:browser` | PASS | 6/6 passed in 2.9s |
| Cross-browser smoke | `PLAYWRIGHT_ALL_BROWSERS=1 npx playwright test` | PASS | 18/18 passed in 9.8s across Chromium, Firefox, and WebKit |
| Lighthouse / Field INP | — | NOT RUN | Deferred to WP2/WP3 after real assets/fonts are introduced |

## Measured Artifact Sizes (`WITH_FIXTURES=1`)

- `dist/index.html`: `11K`
- `dist/_astro/_slug_.Cr_uULkw.css`: `40K` (shared styles + KaTeX CSS)
- `dist/notes/sample-katex-theorem/index.html`: `33K`
- Total `dist/` (including KaTeX font files): `1.4M`

## Screenshots Captured

- `docs/evidence/wp1/screenshots/home-1440-paper.png` (1440×800, Paper)
- `docs/evidence/wp1/screenshots/home-320-paper.png` (320×800, Paper, mobile `<details>` menu, zero horizontal overflow)
- `docs/evidence/wp1/screenshots/note-katex-1440-noir.png` (1440×800, Noir, static KaTeX + CompactHeader + Marginalia)
