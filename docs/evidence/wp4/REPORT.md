# WP4 Archive Contracts & Content Migration Readiness — Verification Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Branch**: `feat/wp4-archive-contracts`
- **Base PR / Commit**: PR #4 (`feat/wp3-homepage-catalogue` @ `7e87de413b82769c800997fba11938b4d89904de`)
- **Owner Visual & Content Approval**: **PENDING**

---

## 1. Visual Refinements Implemented

1. **FeaturedSpread Proportions & Empty Space Elimination**:
   - Applied `align-items: start` on `.featured-spread` in `src/styles/global.css` so `.featured-lead` wraps its content cleanly rather than stretching vertically to match taller secondary items.
   - Added balanced 2-column `.featured-lead--landscape`, `.featured-lead--portrait`, and `.featured-lead--typographic` compositions plus explicit `width`/`height` image rendering and fixture-plate runtime guard (`resolvePlate` rejects fixture plates on non-fixture items) in `src/components/editorial/FeaturedSpread.astro`.
   - Upgraded `.featured-secondary--media` to compact horizontal thumbnail + text (`112px` desktop / `84px` mobile) and `.featured-secondary--typographic` with left accent rule.
   - Constrained mobile portrait cover width (`max-width: 176px`) and tightened mobile featured card spacing.
2. **Non-Repeating Foreword Headline**:
   - Updated `foreword.heading` in `src/data/editorial-config.ts` to `'手稿、作品与实验归档'` so the homepage H1 no longer duplicates masthead subtitle `'个人数字档案馆'`; enforced via `validateEditorialConfig`.
3. **Removal of Unnecessary Raw Route Labels & Jargon**:
   - Replaced raw `{href}` text in `src/components/editorial/CollectionLink.astro` with `'进入 →'` on homepage Collection Index and 404.
   - Replaced raw route strings in `src/pages/infrastructure/index.astro` metadata rows with descriptive labels while preserving real `<a href={svc.route}>` links.
   - Refined public copy in `src/components/editorial/Colophon.astro` and `src/pages/notes/index.astro`.

---

## 2. WP4 Archive Contracts & Migration Readiness

- **Shared Validation Engine**: `src/lib/archive-contracts.mjs` (+ `.d.ts`), consumed by both `src/content.config.ts`, `scripts/validate-content.mjs`, and `scripts/import-content.mjs`.
- **Fixture ID Band Isolation (`DEC-010`)**:
  - Moved dev fixtures to reserved `N-9001..N-9006`, `P-9001..P-9002`, and `N-9999` (`draft`).
  - `N-0001..N-8999` and `P-0001..P-8999` remain unreserved for the Owner's real Founding Collection.
  - Permanent Lab & compatibility accession locks enforced (`L-0001..L-0006`, `L-0007 === typeofpsnlty` unpublished, `L-0008 === kingvamp-site-mcp`).
- **Schema, Discovery & Safety Rules**:
  - Recursive `.md` discovery aligned with Astro `glob({ pattern: '**/*.md' })`; unsupported `.mdx`/other extensions inside `src/content/` fail validation.
  - Strict ISO 8601 calendar dates, `updatedAt >= publishedAt`, allowlisted categories, safe URL schemes (blocking `javascript:`, `data:`, `vbscript:`, `file:`, `//`), meaningful `cover.alt`, explicit `width`/`height` matching `aspect`, ban on `fixturePlate` in production, ban on draft/fixture assets in `public/`, and clean production rejection of `featuredIds` pointing to non-public or fixture entries.
  - Added course & chapter metadata (`course`, `chapter`, `chapterTitle`, `series`, `order`) to Notes schema, `ReadingLayout.astro`, and `/notes/`.
- **Authoring Workflow & Founding Inventory**:
  - Guide: `docs/AUTHORING_WORKFLOW.md`
  - Templates: `docs/templates/note.template.md`, `docs/templates/project.template.md`, `docs/templates/editorial-config.template.ts`
  - Founding Candidate Inventory: `docs/FOUNDING_INVENTORY.md`
  - Safe Dry-Run Importer: `scripts/import-content.mjs` (`npm run import:dry-run`)

---

## 3. Verification Results

> Executed locally on Node `v24.11.0` / npm `11.6.1`.

| Check | Mode | Result | Observed Output |
| :--- | :--- | :--- | :--- |
| `npm run validate:content` | Workspace | **PASS** | 9 content files checked recursively, 0 production public IDs, 8 fixture public IDs, 16 unique note hash keys |
| `npm run test:contracts` | Synthetic Negative Tests | **PASS** | `9/9` suites passed (`node --test tests/wp4-contracts.test.mjs`) |
| `npm run build` | Clean Prod | **PASS** | `astro check`: 0 errors, 0 warnings, 0 hints (49 files); `15` HTML pages |
| `npm run verify:dist` | Clean Prod | **PASS** | 15 HTML pages verified; zero fixtures, placeholders, or `9xxx` IDs |
| `npm run measure:assets` | Clean Prod | **PASS** | Homepage compressed `15811` B (`15.44 KiB` <= `150 KiB`; HTML `8914` raw / `3194` gz; CSS `53512` raw / `12617` gz; JS `0` files) |
| `npm run test:prod` | Clean Prod | **PASS** | `2 passed` (Chromium production & legacy hash tests) |
| `PUBLIC_INCLUDE_FIXTURES=1 npm run build:fixtures` | Fixtures | **PASS** | `astro check`: 0 errors, 0 warnings, 0 hints (49 files); `24` HTML pages |
| `PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | Fixtures | **PASS** | 24 HTML pages verified |
| `npm run measure:assets` | Fixtures | **PASS** | Homepage compressed `17590` B (`17.18 KiB`; HTML `15281` raw / `4973` gz; CSS `53512` raw / `12617` gz; JS `0` files; KaTeX `59` fonts / `1072948` B / `256168` B woff2) |
| `WP4_EVIDENCE_DIR=docs/evidence/wp4/screenshots PLAYWRIGHT_ALL_BROWSERS=1 npm run test:browser` | Chromium / Firefox / WebKit | **PASS** | `60 passed, 6 skipped` (all 6 skips are optional WP2 & WP3 screenshot tests skipped when `WP2_EVIDENCE_DIR`/`WP3_EVIDENCE_DIR` are unset) |

---

## 4. Updated Visual Evidence (`docs/evidence/wp4/screenshots/`)

- `wp4-home-1440-paper.png`, `wp4-home-1440-noir.png`
- `wp4-home-390-paper.png`, `wp4-home-390-noir.png`
- `wp4-specimen-paper.png`, `wp4-specimen-noir.png`

---

## 5. Remaining Release Blockers & Scope Compliance

- **Release Blockers**:
  1. Owner visual & content approval (`PENDING`)
  2. Owner-supplied approved `foreword.body`, `personalIntro`, `now`, `publicContacts`, real Note/Project Markdown sources, and sanitized media/PDFs
  3. WP5 legacy tool audit, staging compatibility preview, and explicit deployment authorization
- **Scope Compliance**: No deployment, no Wyse 3040 / DNS / proxy / auth changes, no bulk migration, no Gallery/Museum implementation, no private source scraping or invented content, no branch merges or force-pushes.
