# FC-001 / P-0001 Approved Archive Integration — Verification Report

- **Repository**: `kingvamp4r/kingvamp-site-v3`
- **Branch**: `feat/wp4-closeout` (PR #6)
- **Previous Baseline Head SHA**: `4b01cbc7da63f7f990d7d4971fa0d0cabf863e80`
- **Authority Document Verification (`docs/editorial/fc-001/`)**:
  - `docs/editorial/fc-001/P-0001.md`: SHA-256 `f5d1bae0ae379bd0dcf48b93cf7a9c43568c46f5bd13c512ddb220a0dfa17c4a` (**MATCH**)
  - `docs/editorial/fc-001/P-0001-APPROVAL.md`: SHA-256 `fcb410eb54cc5c090dae78f884a24db105de42eda81a259b76a96b76af76eae6` (**MATCH**)
  - Imported candidate `src/content/projects/kingvamp-site-v3.md`: SHA-256 `4d69b068b62c044caae59d6f72e9cb6e20ae7e94664ab35bd04e91195680ea1e` (**MATCH**)

## 1. Approval & Publication Boundaries (`DEC-012`, `DEC-013`)

- **Foundation Visual Design**: **APPROVED** (Design System **FROZEN** for v3.0)
- **ER-001 Editorial Content**: **APPROVED** (unchanged)
- **P-0001 Archive Body**: **APPROVED WITHOUT CHANGES** (AI-assisted development disclosure and ER-001 historical baseline metrics explicitly **RETAIN**ed)
- **P-0001 Homepage Lead Feature**: **APPROVED** (`APPROVED_ARCHIVE_CONFIG.featuredIds: ['P-0001']`, typographic fallback; zero fabricated covers/repo/demo links)
- **Provisional Publication Date Notice**: `publishedAt: "2026-12-10"` in `P-0001` is a **provisional release-candidate date** to satisfy archive validation ONLY. Prior to any future live deployment, it MUST be replaced with the actual first public release date under explicit Owner authorization (`updatedAt` omitted; schema unchanged).
- **Production Deployment**: **NOT AUTHORIZED** (Gallery & Museum remain deferred)

---

## 2. Importer Execution (`scripts/import-content.mjs`)

1. `--dry-run`: Validated candidate `kingvamp-site-v3.md` against existing archive baseline (`suggestedNextProductionId: P-0001`, `proposedDestination: src/content/projects/kingvamp-site-v3.md`, `errors: []`).
2. `--write`: Imported exclusively (`O_CREAT | O_EXCL`) with zero overwrites (`errors: []`), byte-identical SHA-256 `4d69b068b62c044caae59d6f72e9cb6e20ae7e94664ab35bd04e91195680ea1e`.

---

## 3. Verification Results

> Historical ER-001 metrics (`12/12` contracts, `57 passed / 9 optional skipped`, `16.1 KiB` gzip homepage baseline) remain documented in `docs/evidence/wp4-closeout/REPORT.md` and inside `P-0001` prose. Below are the **new measurements** collected after integrating `P-0001`:

| Check | Mode | Result | Observed Output |
| :--- | :--- | :--- | :--- |
| `npm run validate:content` | Workspace | **PASS** | 10 content files checked recursively, 1 production public ID (`P-0001`), 8 fixture public IDs, 16 unique note hash keys |
| `npm run test:contracts` | Synthetic & Isolation Suite | **PASS** | `12/12` passed across 2 suites (`tests/wp4-contracts.test.mjs`, `tests/wp4-closeout.test.mjs`) |
| `npm run build` | Clean Prod | **PASS** | `astro check` (51 files): 0 errors, 0 warnings, 0 hints; `16` HTML pages (includes `/projects/kingvamp-site-v3/index.html`) |
| `npm run verify:dist` | Clean Prod | **PASS** | 16 HTML pages verified, 1 production public entry, zero fixtures/drafts/unapproved PII |
| `npm run measure:assets` | Clean Prod (Post-P-0001) | **PASS** | Homepage compressed `16792` B (`16.4 KiB` <= `150 KiB`; HTML `10914` raw / `3998` gz; CSS `54765` raw / `12794` gz; JS `0` files) |
| `FC001_EVIDENCE_DIR=docs/evidence/fc001-p001/screenshots npm run test:prod` | Clean Prod | **PASS** | `4 passed, 1 skipped` (only optional ER-001 `WP4_PROD_EVIDENCE_DIR` task skipped; includes P-0001 prose/byline/a11y checks & 12 clean prod captures) |
| `PUBLIC_INCLUDE_FIXTURES=1 npm run build:fixtures && PUBLIC_INCLUDE_FIXTURES=1 npm run verify:dist` | Fixtures | **PASS** | `astro check` (51 files): 0 errors, 0 warnings, 0 hints; `25` HTML pages checked |
| `npm run measure:assets` | Fixtures (Post-P-0001) | **PASS** | Homepage compressed `17859` B (`17.44 KiB`; HTML `15544` raw / `5065` gz; CSS `54765` raw / `12794` gz; JS `0` files) |
| `PLAYWRIGHT_ALL_BROWSERS=1 npm run test:browser` | Chromium / Firefox / WebKit | **PASS** | `57 passed, 9 skipped` (9 skips = optional screenshot cases when `WP2_EVIDENCE_DIR`/`WP3_EVIDENCE_DIR`/`WP4_EVIDENCE_DIR` are unset) |

---

## 4. Clean Production Candidate Screenshots (`docs/evidence/fc001-p001/screenshots/`)

12 full-page captures across Paper & Noir at `390px` and `1440px` (review evidence only; not approved cover assets):

- Homepage (`P-0001` typographic lead feature + `作品（1 项）`): `home-390-paper.png`, `home-390-noir.png`, `home-1440-paper.png`, `home-1440-noir.png`
- Projects Catalogue: `projects-catalogue-390-paper.png`, `projects-catalogue-390-noir.png`, `projects-catalogue-1440-paper.png`, `projects-catalogue-1440-noir.png`
- P-0001 Project Detail (`/projects/kingvamp-site-v3/`): `p0001-detail-390-paper.png`, `p0001-detail-390-noir.png`, `p0001-detail-1440-paper.png`, `p0001-detail-1440-noir.png`

---

## 5. Remaining Blockers & Scope Compliance

1. Replacement of `P-0001`'s provisional `publishedAt: "2026-12-10"` with actual first public release date at authorized go-live.
2. Additional FC-001 notes/projects/covers (if desired prior to go-live) remain pending separate owner approval.
3. WP5 legacy service compatibility/migration checks and explicit production deployment authorization (`NOT AUTHORIZED`).
