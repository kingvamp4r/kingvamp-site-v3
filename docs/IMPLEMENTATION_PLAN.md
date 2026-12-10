# Kingvamp.asia v3 — Implementation Plan & Agent Handoff

规范版本 1.0-draft。执行前阅读 `PRODUCT_SPEC.md` 与 `DESIGN_SYSTEM.md`；本文件规定工程顺序、验证证据、风险与权限边界。目标是可审阅的 v3.0，而非无边界重写。

## 0. Baseline and operating rules

- Repository: `kingvamp4r/kingvamp-site-v3`；先前审阅 PR #1 `feat/astro-monograph-spa`，commit `e43e5c02b3020e3ec3f02462319822fa1181a9ca`。这是历史基线，不是当前仓库状态的保证。
- 首先检查分支、PR 状态、当前 HEAD、工作树、lockfile、现有 CI、Node 版本、路由与内容；不覆盖其他未提交工作。若 PR #1 仍开且允许在其基础上工作，使用独立后续分支/PR 或由 Owner 指定继续该分支；不得擅自合并或 force push。
- 用锁定依赖 `npm ci`（核验 package manager 与 Node 版本后），记录实际 baseline `npm run build` 和失败项。不得把历史 PR 自报零错误当作本次验证结果。
- Astro 5/TypeScript/Markdown/KaTeX 原样继承已可用功能；升级框架或添加依赖需要明确收益，不擅自引入 React 全站运行时、数据库或 Node 生产常驻进程。确认安装版本 API 后再采用具体 Astro ClientRouter、getStaticPaths 等接口。
- 保留既有路由和工具；本地、测试环境操作不修改 Wyse 生产站点、反向代理、DNS、证书、systemd 或认证。生产操作必须另行 Owner 授权；不得连接或改动未授权主机。
- 不使用个人对话、真实身份、私人联系信息自动填充内容；无批准内容时保留明确的 dev-only fixture，生产构建不得发布占位符。不得输出 token、密钥、内部主机路径、管理链接或未经审核的日志。
- 每个 WP 以可独立 review 的 commit/PR 或清楚划分的 commit group 提交。报告实际完成、测试、失败与未完成项；不通过关闭断言、跳过测试或放松安全要求换取绿灯。

## 1. Proposed repository organization

```text
src/
  components/
    editorial/          # Masthead, ArchiveEntry, FeaturedSpread, Marginalia...
    navigation/         # Navigation, ThemeSwitcher, Breadcrumb
    content/            # FigurePlate, TheoremBlock (when needed)
  layouts/              # BaseLayout, ReadingLayout, CatalogueLayout, ObjectLayout
  content/notes/        # published / approved content and safe dev fixtures
  content/projects/
  content.config.ts
  data/                 # public registries / site config; NO internal ops secrets
  lib/                  # schema, public content aggregation, links, validation
  pages/
    index.astro
    notes/index.astro
    notes/[...slug].astro
    projects/index.astro
    projects/[...slug].astro
    lab/index.astro
    lab/[slug].astro
    about/index.astro
    infrastructure/index.astro
    changelog/index.astro
    404.astro
  styles/               # tokens.css, typography.css, global.css, layout/component CSS
public/                 # only intentionally public assets; validated staged tools
scripts/                # safe content validation and tool migration helpers
tests/                  # content/route tests and browser smoke tests
.github/workflows/      # non-deploy CI initially
docs/                   # these specifications + evidence index and decision log
```

Directory naming and exact module boundaries are implementation defaults. `public/` is copied verbatim: no drafts, secrets, server config, backups or private assets there. Private/production ops inventories must stay outside the public website source/build; non-sensitive sanitized compatibility manifest can be versioned. Do not replace the existing app directories by blanket copying.

## 2. Work packages (dependency order)

### WP1 — Architecture Foundation (first PR)

Goal: independently addressable, static, safe foundation without changing the intended brand/layout radically.

Tasks:
1. Inventory existing PR assets, actual route/slug behavior, content schemas and build output. Document baseline and constraints. Preserve prior design tokens and KaTeX capability.
2. Replace all-in-one hash view (`src/pages/index.astro`) with Astro native static pages; generate notes via content collection and `getStaticPaths` or supported installed-version API. Canonical trailing slash policy for new static routes; avoid touching legacy proxy paths.
3. Build page-specific metadata/canonical/H1, compact header support, 404 and direct load/reload navigation. Add hash compatibility shim matching explicit known routes; test ordinary anchors, unknown slug handling, query preservation if applicable, no redirect loops. For unknown legacy note hash show clear fallback or route to a true not-found page; document policy.
4. Extract shared components and public content helper; preserve public filtering. Avoid per-page full article index repeated across all notes; use bounded adjacent/related items, one main index, and local TOC. No O(n²) listing materialization.
5. Strip internal debug/telemetry fields from public data and templates; remove fabricated `ONLINE`/disk/daemon metrics. Keep useful sanitized tool registry; explicit unknown or not-monitored state. Ensure all registered existing live routes remain unchanged in production (no deployment in WP1).
6. Set up deterministic CI for locked install, content validation, astro check/build, static route/HTML checks and initial browser smoke; no production credentials or deployment workflow.

Acceptance: distinct HTML for core pages and approved article samples; direct load with JS disabled; compatibility route tests; unique metadata; no hidden unrelated full article HTML in homepage; valid 404 response verified under production-like static server configuration; sanitized output scan; build/test reports. New pages with no approved content may be preview-only or clear empty state, not fictitious entries.

### WP2 — Editorial Archive Design System

Depends on WP1. Implement brand `Kingvamp.asia`, full and compact masthead, colors, spacing, responsive grid, typography and reusable editorial components as specified. Theme: system/paper/noir; pre-paint initialization and fallback, CSS-only legibility; no mandatory external font dependency. Add focus styles, skip link, responsive nav, reduced-motion. Implement formula/code overflow, figure captions and link styles. Capture component/page screenshots; preview fixtures not publicly deployed. Optional ClientRouter only after native navigation tests pass, and only if enhancements do not regress focus/history/theme.

Acceptance: Paper and Noir screenshots at required viewports; no brand overflow, no horizontal page scroll; keyboard navigation and contrast checks; 200% zoom check; JS-disabled readable content; no layout shift from images with known dimensions; any font licenses and actual transfer size documented. Owner visual approval required before declaring design finalized.

### WP3 — Homepage and core catalogue

Depends on WP2. Build seven-zone homepage with approved data or staging-only fixtures. FeaturedSpread 1+0–2, auto recent public entries (limit 6), editorial hierarchy, optional real cover, no debug state. Establish notes index/detail, projects index/detail, lab directory and about with content-driven layouts; remove dead links and placeholder public UI. Implement real tool launch/Repo links only after verifying targets; separate maintenance state and uptime. About and Now depend on Owner-provided approved text; do not infer.

Acceptance: no placeholder copy in release build; zero, one and many entries produce graceful layouts; long titles and missing cover supported; content added via Markdown appears in indexes without template changes; screenshots and browser tests show intended hierarchy. Missing approved text/content is an explicit release blocker, not permission to invent facts.

### WP4 — Archive contracts and content migration

Depends on WP1/WP3 (schema foundations can start in WP1). Enforce permanent IDs/slug aliases, ISO dates, categories/tags, public visibility, valid related references, cover alt, safe URL scheme. Preserve existing tool IDs and document migration mappings. Add article TOC, math/proof formatting, PDF links when available, projects metadata and optional related links. Validate `draft` excluded from every public output including filenames/assets, lists, relationship indexes, SEO. Add bounded list pagination only when needed; do not introduce search backend. Migrate only reviewed actual content.

Acceptance: tests for duplicate IDs/slugs, invalid date/visibility, broken references, non-public entries, empty archives, malformed math or overflow, safe external links. Include fixture count and rejection evidence. Scan generated HTML/JS/JSON/assets for known sensitive canaries and placeholder patterns; manual review still required (a scan cannot prove absence of all secrets). Never store real private data as test fixtures.

### WP5 — Legacy migration, acceptance and production readiness

Depends on WP1–WP4. Build sanitized route matrix from README plus authorized read-only inspection or Owner-provided config. Classify each tool: migrate static / API-dependent / repo-link / preserve-only. Inspect `stage-tools.sh` and improve with default dry-run, explicit allowlisted sources and destinations, canonical path containment checks, exclusion of secrets/backups/service backend, safe symlink handling, reviewed file manifest, separate temporary staging directory. Do not use `rsync --delete` against existing directories or production roots; if deletion is truly needed, require explicit narrow authorization and review of plan. Never transfer live secrets or blindly stage entire old tree. `EXIF Editor` API compatibility and any `CUMCM Workflow` repo-link classification require verification before migration.

Construct preview with isolated document root; ensure paths for existing services continue resolving to original handlers, including APIs, `/content/`, test app and independent virtual host. Validate with safe read-only checks or mocks using non-mutating endpoints; never invoke admin mutations or probe sensitive live endpoints without authorization. Confirm statuses, content type, redirect and auth boundaries against baseline; check actual reverse proxy route precedence, no catch-all SPA rewrite.

Acceptance: full regression suite, production-like preview, reviewed route matrix, dependency/security scan report, visual review, deployment/rollback plan, content/privacy sign-off. Actual deployment is separate Owner-authorized operation; merging WP5 does not authorize it.

### Deferred
v3.1 Gallery / Museum, cross-archive visual links, device timeline; v3.2 full site search/RSS/aggregate discovery. Do not implement now unless Owner changes scope. Ensure current architecture supports them without storing empty placeholder pages.

## 3. Test and evidence matrix

| Gate | Required evidence | Blocking condition |
|---|---|---|
| Build | `npm ci`, `npm run build`, actual tool versions, exit codes | Build/check fails or unreviewed new warnings |
| Content | Schema and public filtering tests; links/metadata/IDs | Broken internal links, duplicate IDs, draft leakage, fictitious production content |
| Routes | Native URLs, hash mapping, anchors, direct load, 404 HTTP status | Missing canonical content, loops, legacy regression |
| Browser | Playwright or equivalent (Chromium; Firefox and WebKit where supported), no JS smoke, console errors, theme + reload + back/forward | Core navigation/content fails; unexplained runtime errors |
| Responsive | Screenshots and overflow checks at 320/390/768/1024/1440/1920px, both themes | Global overflow, clipping, unreadable body, broken menus |
| A11y | Automated scan plus keyboard/manual contrast/200% zoom/reduced motion | Known critical/serious issue in core flow or failure of explicit accessibility requirement |
| Math | Real KaTeX HTML and long equation/inline rendering checks | Raw math source unexpectedly shown, formula causes global overflow |
| Privacy | Public artifact review; route/auth inventory; secret canaries | Internal/private data or admin endpoint accidentally published |
| Performance | Representative homepage and long note, repeatable lab runs and report | Major regression against accepted baseline or unmet agreed release budgets without Owner-approved exception |
| Migration | Tool file manifest, dry-run logs, read-only compatibility evidence | Unknown route collision, unverified changed live service, unsafe migration |
| Release | Owner visual/content approval, deployment authorization, backups/rollback evidence | Missing approval or incomplete rollback readiness |

Performance goals: LCP <=2.5s, CLS <=0.1, INP <=200ms at p75 in actual field data when available. Before launch use reproducible lab tests on documented hardware/network/browser, report at least three runs and median plus variation; INP is a field/interaction metric and cannot be claimed from Lighthouse alone. Use TBT or scripted interaction latency as clearly labeled lab proxy. No claim of field compliance without field evidence. Candidate build budgets: initial homepage compressed HTML+CSS+JS <=150 KiB excluding images/fonts, homepage route JS <=60 KiB compressed, no unrelated full article content. Establish actual baseline and justify deviations; image/font budgets set after real assets are supplied. Responsive image sizes, explicit dimensions, below-fold lazy loading, no unnecessary third-party requests.

Evidence storage: `docs/evidence/` or PR CI artifacts (sanitized). For each test record commit SHA, command, environment, timestamp, result and relevant screenshot/log. Keep artifacts out of public site output. Missing test environment must be reported as NOT RUN, never passed by assumption. Browser screenshots are real captures, not design mockups.

## 4. Deployment and rollback protocol (plan only)

1. Owner separately authorizes environment, route scope, maintenance window and deployment method. Capture current production version, route/auth matrix, relevant config backups and restore procedures without exposing secrets in PR.
2. Build exact reviewed commit with locked dependencies; hash immutable artifact; stage in isolated versioned directory, not live root. Use staging host/config with restricted access. No blanket copy/rsync into existing service roots.
3. Verify staging homepage/routes, content and both themes, read-only compatibility checks, configuration syntax (if config changes are approved), disk availability and rollback target. Verify private/internal routes remain protected.
4. Owner approves go-live; atomically switch only the approved static site root (e.g. versioned release symlink if supported by actual host configuration). Do not assume this layout exists. Reload proxy only if explicitly required and authorized.
5. Run read-only post-deploy smoke and compare to baseline; on route/auth regression or broken main navigation, revert to last known-good artifact/config via verified procedure. Stop rollout on uncertainty; report state and rollback result. Do not modify unrelated services to make smoke pass.

No production access was used to prepare this specification; actual host configuration and ability to atomically switch/rollback remain to be verified.

## 5. Codex first-task handoff

Copy the following as the first task after placing the three reviewed files under `docs/` (or providing them directly to the agent). Do not authorize later work implicitly.

```text
/goal
Implement WP1 — Architecture Foundation for kingvamp4r/kingvamp-site-v3.
Read PRODUCT_SPEC.md, DESIGN_SYSTEM.md and IMPLEMENTATION_PLAN.md completely.
Owner-confirmed direction: personal digital archive, Chinese-first, restrained editorial motion, monograph/archive hybrid, Kingvamp.asia masthead.
Start by verifying current repository/PR/HEAD, worktree cleanliness, dependency lock, and baseline checks. Historical PR #1 commit e43e5c0 is a reference, not permission to overwrite later work.
Deliver native Astro static routes, independent note pages, legacy hash compatibility, component separation, accurate public registry/status and removal of internal telemetry from public output, plus CI and route/content/browser smoke tests. Preserve existing visual language and registered service boundaries. Adopt the new brand spelling in shared layout if straightforward; defer the full visual redesign to WP2. Use only authorized development files and safe fixtures. No new production content inferred from personal data.
Do not modify the production Wyse host, proxy/DNS, authentication, live service roots, or deploy. Do not perform bulk legacy tool migration, Gallery/Museum, or expand to WP2–WP5. Do not merge or force-push. If the intended PR branch has changed, document the safe branch strategy before modifying code.
Run verifiable checks from WP1. For any failed/unavailable check, identify blocker and mark NOT RUN or FAIL rather than imply success. Preserve reviewable commits. Return a concise report: base/head SHAs, files/routes changed, checks with actual outcomes, sanitized evidence links/paths, risks and remaining items, and PR link if authorized and created. Stop when WP1 acceptance is satisfied or a blocker prevents safe progress; no production deployment.
```

## 6. Review decisions pending

Owner has confirmed product identity, language, motion direction, layout family and brand spelling. Route names, archive prefixes, font choices, exact tokens, favicon/seal, component names, work packages, acceptance budgets and release boundaries are implementation defaults proposed for review. Before production the Owner must supply approved personal text/contact data, featured entries/imagery, list of publicly visible services, actual legacy route inventory, and final release authorization. Record changes in a decision log with date, rationale and affected files. Do not treat this document as a claim that implementation or testing has already occurred.
