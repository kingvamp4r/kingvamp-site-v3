# FC-001 / P-0001 — Owner Approval & Import Record

- Approval date: 2026-12-10
- Record: P-0001 · Revision 01
- Author: Lucian Liu
- Body: APPROVED, no changes
- AI-assisted development disclosure: RETAIN
- Engineering verification data: RETAIN
- Homepage lead feature: APPROVED (order 1)
- Foundation visual design: APPROVED; Design System frozen
- Production deployment: NOT AUTHORIZED
- Reviewed evidence baseline: `4b01cbc7da63f7f990d7d4971fa0d0cabf863e80` (PR #6)

## File contract

| Supplied file | Intended repository destination | SHA-256 |
|---|---|---|
| `P-0001.md` | `docs/editorial/fc-001/P-0001.md` | `f5d1bae0ae379bd0dcf48b93cf7a9c43568c46f5bd13c512ddb220a0dfa17c4a` |
| `kingvamp-site-v3.md` | `src/content/projects/kingvamp-site-v3.md` | `4d69b068b62c044caae59d6f72e9cb6e20ae7e94664ab35bd04e91195680ea1e` |
| `P-0001-APPROVAL.md` | `docs/editorial/fc-001/P-0001-APPROVAL.md` | not self-hashed |

The canonical Markdown is byte-identical to the approved review draft. The import candidate maps the original H1 to `title` because ReadingLayout supplies the page H1; all remaining Markdown is byte-identical. The summary is extracted verbatim from the abstract. Tags, slug, category and active status are proposed implementation metadata. Do not change the approved wording or data.

## Publication boundary

The supplied import candidate uses `visibility: public` to enable clean production-mode candidate builds in an isolated local or review branch. This does NOT authorize publication to the live site, merging, or deployment. The mandatory `publishedAt: "2026-12-10"` is a provisional candidate value chosen to satisfy the current schema, NOT a factual publication date. Record it as provisional and require explicit release authorization and replacement with the actual first public release date before any live deployment. Omit `updatedAt` until a genuine revision exists. Do not use the build date as the publication date. Do not modify the schema merely to accommodate this temporary value.

If current repository automation deploys a branch or publishes an externally accessible preview, do not push a candidate that triggers such automation; keep the work local until safe review is possible.

## Integration

- Check current repository and stacked PR baseline; confirm accession and slug are unused. Never overwrite a different accession or silently reassign an ID.
- Import via existing hardened dry-run and write tooling after validating the supplied source. Preserve the exact approved body, with the H1 represented once by the layout.
- Set approved production editorial `featuredIds` to place P-0001 first; preserve any separately approved selections, and do not include unapproved IDs or fixtures.
- Update the decision log, visual approval record and founding inventory. Preserve historical reports; append new approvals rather than rewriting historical test evidence.
- Do not add a cover, screenshots, diagrams, repository URL, demo URL, PDF, private data, contact information or other entries without separate approval. Use the existing typographic fallback.
- Keep ER-001 and deferred Gallery/Museum unchanged. Do not begin WP5 or deploy.

## Evidence scope

The 12/12 contract tests, 57 passed browser tests, 9 optional screenshot skips, and 16.1 KiB gzip HTML/CSS measurement refer to the historical ER-001 baseline, not the new content build or actual network transfer. Record any new verification metrics separately and do not revise the approved body automatically.

Review sources (internal approval evidence only; not automatically published links):
- https://github.com/kingvamp4r/kingvamp-site-v3/pull/1
- https://github.com/kingvamp4r/kingvamp-site-v3/pull/6
- https://github.com/kingvamp4r/kingvamp-site-v3/blob/4b01cbc7da63f7f990d7d4971fa0d0cabf863e80/docs/evidence/wp4-closeout/REPORT.md
- https://github.com/kingvamp4r/kingvamp-site-v3/actions/runs/48495959230
