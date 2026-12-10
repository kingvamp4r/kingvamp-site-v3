# Kingvamp.asia v3 — 首批公开馆藏候选清单（Owner Review Inventory）

> **状态**：**`ER-001` 与首批条目 `P-0001` 已获 Owner 批准并集成至候选构建（2026-12-10）；其余手稿与项目候选条目仍待提供源文本；生产部署尚未授权。**

本清单依据 `PRODUCT_SPEC.md`、`ER-001` 与 `FC-001` 记录首批馆藏推进状态；任何未批准条目均不得自动生成或推广。

---

## 1. 全局首页与关于页必填输入（`APPROVED_ARCHIVE_CONFIG`）

| 字段 | 当前状态 | 所需 Owner 输入与约束 |
|---|---|---|
| `foreword` / `personalIntro` / `now` / `collections` / `colophon` | **已由 ER-001 批准集成（2026-12-10）** | 权威文本见 [RELEASE-001.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/editorial/RELEASE-001.md)；作者署名 `Lucian Liu` |
| `publicContacts` | `[]`（ER-001 §6 明确暂不公开） | 可选；若未来补充须使用经确认安全的公开联系渠道 |
| `featuredIds` | **`['P-0001']`（已于 FC-001 批准首条主推）** | `P-0001` 作为首页主推（order 1，纯文字排版回退）；其余候选条目批准后可按需追加 |

---

## 2. 首批馆藏候选目录（Candidate Collections）

### A. 手稿区（`src/content/notes/`，分配自 `N-0001` 起）

| 候选专题 | 建议起始 ID 槽位 | 建议分类 / 结构 | 所需 Owner 输入（待提供） |
|---|---|---|---|
| **数学笔记（Mathematics Notes）** | `N-0001+` | `category: mathematics`；按 `course` + `chapter` 分目录 | 1. 选定首批公开的 1–3 讲/篇原始 Markdown 或 LaTeX 讲义<br>2. 公式格式核对（`$` / `$$`）与章节序号<br>3. 若附带 PDF，提供已脱敏的公开 PDF 文件 |
| **计算机与基础设施笔记（Computing & Infrastructure Notes）** | `N-000x` | `category: computing` / `architecture` | 1. 经脱敏的公开工程/系统设计文章<br>2. 确认不含主机名、内网地址、非公开端口、路径及凭据 |

### B. 作品区（`src/content/projects/`，分配自 `P-0001` 起）

| 候选项目 | 建议起始 ID 槽位 | 当前仓库核实情况 | 所需 Owner 输入（待提供） |
|---|---|---|---|
| **Kingvamp.asia V3 项目本身** | **`P-0001`（已批准集成）** | **Owner 已批准并集成**（[kingvamp-site-v3.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/src/content/projects/kingvamp-site-v3.md)） | **已完成文本集成与首页主推（`featuredIds: ['P-0001']`）**；`publishedAt: "2026-12-10"` 为临时发布候选日期，上线前须替换为实际首次公开发布日；封面图/仓库/演示链接暂不附加（未另行批准） |
| **KV AI Platform** | `P-0002`（候选） | 仓库内无公开源文本；待 Owner 确认可公开范围 | 1. 公开允许提及的项目名称、状态、技术栈与摘要<br>2. 禁止暴露私有 API 端点、内部部署或私密配置<br>3. 如配架构图/截图，须先按工作流剥离元数据并确认批准 |
| **MathNotes 工作流（MathNotes Workflow）** | `P-0003`（候选） | 与既有 `/math/`、`/mathnotes/` 相关，目前未读私密后端 | 1. 公开说明文档、设计决策与适用方式<br>2. 确认拟公开引用的公开链接或独立入口 |

### C. 实验室既有工具清单（`src/data/site.ts`，`L-0001` – `L-0008`）

| Accession ID | 固定 Slug | 名称 | 当前状态 | 待 Owner 确认事项 |
|---|---|---|---|---|
| `L-0001` | `resume-builder` | 本地简历生成器 | 已建档，未启公开运行入口 | 是否在 WP5 静态迁移公开启动入口 `/tools/resume-builder/` |
| `L-0002` | `kv-workspace` | KV Workspace | 已建档，无公开下载 | 是否补充公开仓库或发布页链接 |
| `L-0003` | `poem-index` | 随机诗句索引 | 已建档，未启公开运行入口 | 是否在 WP5 迁移至 `/tools/poem-index/` |
| `L-0004` | `hitman-wiki` | Hitman Wiki 中文知识库 | 已建档，未启公开运行入口 | 是否在 WP5 迁移并核实资源授权 |
| `L-0005` | `cumcm-workflow` | CUMCM 全流程工作流 | 公开 GitHub 仓库已核实可访问 | 维持仓库链接或追加补充说明 |
| `L-0006` | `exif-editor` | EXIF 信息编辑器 | 标记 `experimental`，无公开入口 | WP5 前需确认是否含受限 API 依赖 |
| `L-0007` | `typeofpsnlty` | *(兼容保留，不公开)* | 永久保留于 `COMPATIBILITY_ACCESSIONS` | 保持非公开兼容路径 `/test/typeofpsnlty/` 不变 |
| `L-0008` | `kingvamp-site-mcp` | 站点辅助索引服务 | 已建档，仅档案条目 | 维持记录或审定对外文案 |

---

## 3. 上线前必须满足的发布门禁

- ~~至少有 1 篇真实经审核且 `visibility: public`、`fixture: false` 的手稿或作品入库~~（已由 `P-0001` 满足结构前提，可继续补充其余手稿与作品）。
- ~~`APPROVED_ARCHIVE_CONFIG.approvalStatus` 切换为 `'approved'` 并由 `npm run validate:content` 验证通过~~（`ER-001` 与基础视觉已批准，Design System 冻结）。
- **上线部署前必须单独完成**：在独立授权下将 `P-0001` 的临时日期 `2026-12-10` 替换为实际首次公开日、完成 WP5 既有服务迁移/兼容验证，并取得 Owner 正式部署授权。
