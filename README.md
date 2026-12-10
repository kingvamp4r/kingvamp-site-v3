# Kingvamp.asia (v3)

Personal Digital Archive (`kingvamp.asia`) built with **Astro 5** (`output: 'static'`, `trailingSlash: 'always'`).

## Environment & Registry Assumptions

- **Node.js**: `24` (pinned in `.nvmrc` and `.github/workflows/ci.yml`).
- **Package Manager**: `npm` with `package-lock.json` (`npm ci`). GitHub Actions uses the default npm registry; restricted local environments may pass `--registry=https://registry.npmmirror.com` without modifying `package-lock.json`.

## Commands

- `npm ci` — install locked dependencies
- `npm run dev` — start local dev server (includes dev-only content fixtures)
- `npm run build` — clean production check & build (`astro check && astro build`, excludes dev fixtures and drafts)
- `npm run build:fixtures` — check & build with `PUBLIC_INCLUDE_FIXTURES=1` (includes public dev fixtures, excludes drafts)
- `npm run validate:content` — validate content YAML frontmatter schemas, IDs, dates, references, alias uniqueness, and safety rules
- `npm run verify:dist` — inspect built `dist/` for metadata uniqueness, draft exclusion, and sanitized output
- `npm run test:prod` — run Playwright smoke tests against clean production `dist/`
- `npm run test:browser` — run Playwright smoke tests against fixture preview `dist/`

## Specifications & Architecture

- Authoritative specifications live in `docs/PRODUCT_SPEC.md`, `docs/DESIGN_SYSTEM.md`, `docs/IMPLEMENTATION_PLAN.md`, and `docs/DECISIONS.md`.
- Native static routes: `/`, `/notes/`, `/notes/<slug>/`, `/projects/`, `/projects/<slug>/`, `/lab/`, `/lab/<slug>/`, `/about/`, `/infrastructure/`, `/changelog/`, `/404.html`.
- Root `/` runs a legacy hash compatibility shim (`#/` -> `/`, `#/notes` -> `/notes/`, `#/notes/<known-id-or-slug>` -> `/notes/<slug>/`, `#/tools` -> `/lab/`, `#/services` -> `/infrastructure/`, `#/about` -> `/about/`). Retired PR #1 placeholder IDs (`note-01`, `note-02`, `note-03`) resolve to HTTP 404.
