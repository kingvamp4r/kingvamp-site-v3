# Kingvamp.asia v3 — Legacy Tool Migration Inventory & Classification (WP5)

> **Policy**: No live legacy files have been copied or accessed from the production host. Classification below is derived strictly from verified repository data (`src/data/site.ts`, `docs/DECISIONS.md`) and public upstream verification.

---

## 1. Complete Lab & Compatibility Registry (`L-0001` – `L-0008`)

| ID | Immutable Slug | Name | Classification | Current Public State | Asset Ownership & Constraints |
|---|---|---|---|---|---|
| `L-0001` | `resume-builder` | 本地简历生成器 | **Candidate Static Migration** *(Awaiting live file verification)* | Record only (`未监测`, no launchHref) | Must verify self-contained HTML/CSS/JS with zero backend calls or private assets before staging to `/tools/resume-builder/`. |
| `L-0002` | `kv-workspace` | KV Workspace | **Unknown / Awaiting Verification** *(Browser extension)* | Record only (`未监测`, no download link) | Browser extension packages/store links require Owner ownership & license verification; not a web static route unless release artifact approved. |
| `L-0003` | `poem-index` | 随机诗句索引 | **Candidate Static Migration** *(Awaiting live file verification)* | Record only (`未监测`, no launchHref) | Must verify poetry dataset licensing/source before publishing static files under `/tools/poem-index/`. |
| `L-0004` | `hitman-wiki` | Hitman Wiki 中文知识库 | **Candidate Static Migration** *(Awaiting asset/copyright check)* | Record only (`未监测`, no launchHref) | Must verify third-party media/text attribution and static self-containment before public staging. |
| `L-0005` | `cumcm-workflow` | CUMCM 全流程工作流 | **Verified Repository / Release Link** | Active public link to `https://github.com/kingvamp4r/cumcm-workflow-skill` | Upstream repository verified public (`isPrivate: false`); remains linked rather than bulk-copied into site static tree. |
| `L-0006` | `exif-editor` | EXIF 信息编辑器 | **API-Dependent (`service/` backend)** | Record only (`experimental`, `未监测`, no launchHref) | Contains backend `service/` directory in legacy tree (`scripts/stage-tools.sh` note). Cannot migrate as static-only `/tools/exif-editor/` without verified API boundary handling or pure client-side fallback. |
| `L-0007` | `typeofpsnlty` | *(Compatibility Entry)* | **Preserve-Only (`COMPATIBILITY_ACCESSIONS`)** | **Unpublished** outside public Lab UI (`/test/typeofpsnlty/`) | Permanently locked to `L-0007` (`DEC-008`). Do NOT stage into `public/` or overwrite legacy route handler. |
| `L-0008` | `kingvamp-site-mcp` | 站点辅助索引服务 | **Preserve-Only / Local MCP Tool** | Record only (`未监测`, no public web endpoint) | Assigned unused ID `L-0008` (`DEC-008`). No public HTTP interface. |

---

## 2. Staging Allowlist (`scripts/stage-tools.mjs`)

- **Initial V3 Release Note**: Legacy tool static migration is **deferred / optional** for the initial V3 release (`public/tools/` intentionally remains absent).
- **Explicit Tool Selection**: `--tool <slug>` is mandatory (migrating all tools by default is disabled).
- **Eligible Static Candidates**: `resume-builder`, `poem-index`, `hitman-wiki` (and `exif-editor` only with `--with-exif` excluding `service/`). `kv-workspace` (`L-0002`), `cumcm-workflow` (`L-0005`), `typeofpsnlty` (`L-0007`), and `kingvamp-site-mcp` (`L-0008`) are blocked from static migration.
- **Default mode**: `--dry-run` (read-only manifest & SHA-256 checksum preview).
- **Write gate**: Requires explicit `--write --authorize-write` AND non-overlapping `--source-root <verified-local-dir>` + `--dest-root <isolated-staging-dir>`. Staging directly into `public/tools/` additionally requires `--reviewed-manifest <manifest.json>`.
- **Excluded / Rejected**:
  - Excluded non-public files/dirs: `.env*`, `*.key`, `*.pem`, `*.p12`, `*.sqlite*`, `*.db`, `*.bak`, `*.orig`, `*.log`, `config.json`, `secrets*`, `.git/`, `node_modules/`, `service/`
  - Rejected unexpected executables/backend scripts (`.sh`, `.py`, `.php`, `.ts`, etc.) and unreviewed extensions
  - Rejected symlinks (source, destination, and parent ancestors) and partial write failures (auto-cleaned on write error)
  - Destructive `rsync --delete`: **Removed permanently.**
