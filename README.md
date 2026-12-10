# Kingvamp.asia (v3)

Personal Digital Archive (`kingvamp.asia`) built with **Astro 5** (`output: 'static'`, `trailingSlash: 'always'`).

## Commands

- `npm ci` — install locked dependencies
- `npm run dev` — start local dev server (includes dev-only content fixtures)
- `npm run build` — clean production check & build (`astro check && astro build`, excludes dev fixtures and drafts)
- `npm run build:fixtures` — check & build with `PUBLIC_INCLUDE_FIXTURES=1` (includes public dev fixtures, excludes drafts)
- `npm run validate:content` — validate content frontmatter schemas, IDs, dates, references, and safety rules
- `npm run verify:dist` — inspect built `dist/` for metadata uniqueness, draft exclusion, and sanitized output
- `npm run test:browser` — build fixture preview and execute Playwright browser smoke tests

## Architecture Notes (WP1)

- Native static file routes: `/`, `/notes/`, `/notes/<slug>/`, `/projects/`, `/projects/<slug>/`, `/lab/`, `/lab/<slug>/`, `/about/`, `/infrastructure/`, `/changelog/`, `/404.html`.
- Root `/` includes a client-side legacy hash compatibility shim (`#/` -> `/`, `#/notes` -> `/notes/`, `#/notes/<known-id-or-slug>` -> `/notes/<slug>/`, `#/tools` -> `/lab/`, `#/services` -> `/infrastructure/`, `#/about` -> `/about/`) without interfering with ordinary `#anchor` fragments.
- Existing production paths are preserved strictly outside the Astro static build root.
