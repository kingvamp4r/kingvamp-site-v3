# WP5 Dependency Security Audit & Disposition

- **Audited Lockfile**: `package-lock.json` (`astro@5.18.2`, Node `v24.11.0`, npm `11.6.1`)
- **Command Executed**: `npm audit --json` & `npm audit fix --dry-run --json`
- **Summary Counts**: `12` total advisories (`0` info, `5` low, `3` moderate, `3` high, `1` critical)
- **Non-Breaking Patch Availability**: `npm audit fix --dry-run --json` reported `{ added: 0, removed: 0, changed: 0 }` — **zero semver-compatible patches exist**. Every upstream fix requires a breaking major version migration (`astro` `5.18.2` → `7.4.14` or `katex` `0.16.47` → `0.19.1`).
- **Release Decision**: Per WP5 Closeout Gate A policy, `npm audit fix --force` and unreviewed major framework upgrades were **NOT executed**. Unresolved Critical and High findings remain **explicit Release Blockers** unless resolved by a separately reviewed Astro 5 → 7 upgrade PR or covered by explicit Owner risk acceptance.

---

## 1. Complete Vulnerable Dependency Inventory

| Package | Installed | Severity | Advisory IDs (GHSA) | Vulnerable Range | Fixed Version (Available) | Dependency Path |
|---|---|---|---|---|---|---|
| `astro` | `5.18.2` | **Critical** | `GHSA-26w7-cxv4-gfx2` (Critical), `GHSA-2pvr-wf23-7pc7` (High), `GHSA-8hv8-536x-4wqp` (High), `GHSA-j687-52p2-xcff`, `GHSA-xr5h-phrj-8vxv`, `GHSA-jrpj-wcv7-9fh9`, `GHSA-f48w-9m4c-m7f5`, `GHSA-7pw4-f3q4-r2p2`, `GHSA-4g3v-8h47-v7g6`, `GHSA-376h-93r7-7g6f`, `GHSA-98hj-9722-w3j8`, `GHSA-mh32-jxcr-mh9f`, `GHSA-r3h5-4585-7x3w` | `*` (various `<7.4.7`) | `astro@7.4.14` *(Breaking Major)* | Direct dependency (`node_modules/astro`) |
| `sharp` | `0.34.5` | **High** | `GHSA-f88m-g3jw-g9cj`, `GHSA-rgj7-g3m4-5g8c`, `GHSA-wq5f-xc86-pv6w` | `<=0.35.5-rc.1` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` |
| `zod` | `3.25.76` | **High** | `GHSA-mrhx-c7xc-m3w5` | `<4.6.6` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` |
| `zod-to-ts` | `1.2.0` | **High** | Upstream `zod` (`GHSA-mrhx-c7xc-m3w5`) | `<=1.2.0` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` (`zod` → `zod-to-ts` → `astro`) |
| `css-what` | `7.0.0` | Moderate | `GHSA-4x64-245j-54h4`, `GHSA-2xp8-p559-r942`, `GHSA-9j36-46c5-8qff` | `2.0.0 - 8.0.0` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` → `svgo` → `css-select` → `css-what` |
| `css-select` | `6.0.0` | Moderate | Via `css-what` | `2.1.0 - 6.0.0` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` → `svgo` → `css-select` |
| `svgo` | `4.1.0` | Moderate | Via `css-select`, `css-what` | `>=2.0.0` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` |
| `esbuild` | `<0.28.1` | Low | `GHSA-g7r4-m6w7-qqqr` | `>=0.27.3 <0.28.1` | Requires `astro@7.4.14` *(Breaking Major)* | Transitive via `astro` / `vite` |
| `katex` | `0.16.47` | Low | `GHSA-238p-pmpm-9mq7` | `>=0.11.0 <0.18.2` | `katex@0.19.1` *(Breaking Major)* | Direct dependency (`node_modules/katex`) |
| `micromark-extension-math` | `3.1.0` | Low | Via `katex` (`GHSA-238p-pmpm-9mq7`) | `*` | `remark-math@3.0.1` *(Breaking downgrade/major)* | Transitive via `remark-math` |
| `remark-math` | `6.0.0` | Low | Via `micromark-extension-math` | `>=4.0.0` | `remark-math@3.0.1` *(Breaking)* | Direct dependency |
| `rehype-katex` | `7.0.1` | Low | Via `katex` | `>=2.0.0` | `rehype-katex@1.2.0` *(Breaking)* | Direct dependency |

---

## 2. Applicability & Risk Assessment

1. **Exploit Prerequisites**:
   - **`astro` Critical/High**: `GHSA-26w7-cxv4-gfx2` (AVIF image optimization RCE), `GHSA-2pvr-wf23-7pc7` (Host header SSRF in prerendered error page), `GHSA-8hv8-536x-4wqp` (unescaped slot name XSS), and `@astrojs/node` adapter path issues require either a live Astro SSR/Node runtime, enabled AVIF image optimization endpoints processing untrusted inputs, JSX/MDX unescaped tags, or View Transitions directives.
   - **`sharp`**: Requires processing untrusted attacker-supplied raster/SVG/HEIF images at build or runtime.
   - **`zod` / `zod-to-ts`**: Requires parsing untrusted oversized JSON/array payloads into constrained Zod schemas.
   - **`esbuild`**: Explicitly affects Windows development servers only (`GHSA-g7r4-m6w7-qqqr`).
   - **`katex`**: Requires pre-existing prototype pollution combined with untrusted LaTeX `trust` usage.
2. **Applicability to Static Production Artifacts (`dist/`)**:
   - Production deployment serves **pre-built static HTML, CSS, and font files** (`output: 'static'`, `jsFiles: []`). Zero Node/Astro server runtime, `@astrojs/node`, AVIF endpoints, SSR routes, or runtime `zod` validation execute in production.
   - However, static output **does not** eliminate build/CI supply-chain relevance.
3. **Applicability to Build, CI, and Development Environments**:
   - Build and CI (`ubuntu-latest` / macOS arm64) run `astro check`, `astro build`, and Vite dev server on **repository-committed, schema-validated Markdown only** (`src/content/`). Untrusted third-party PRs or untrusted binary uploads should never be built in privileged environments without review.

---

## 3. Remediation Requirements & Release Decision

- **Breaking Upgrade Scope**: Resolving Critical/High advisories requires migrating `astro` `5.18.2` → `7.4.14` (2 major versions), requiring full Content Collections loader, `astro:content`, Shiki/Vite plugin, and `astro check` compatibility re-verification in a dedicated upgrade PR.
- **Disposition**:
  - **Hold / Defer Upgrade**: Do not apply breaking Astro 7 upgrade inside this narrow WP5 closeout.
  - **Release Blocker**: Critical (`astro`) and High (`sharp`, `zod`, `zod-to-ts`) remain **OPEN RELEASE BLOCKERS** pending Owner choice between:
    1. Scheduling a dedicated **Astro 5 → 7 upgrade PR** prior to live go-live, OR
    2. Explicit **Owner written risk acceptance** for static-only `output: 'static'` builds on trusted inputs.
