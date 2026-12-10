# Kingvamp.asia v3 — 内容创作、导入与隐私工作流

本指南规定从本地撰写草稿到安全入藏发布（WP4+）的标准化流程，所有检查规则与 `npm run validate:content` 保持单源一致（[archive-contracts.mjs](file:///Users/liuliyuan/Developer/kingvamp-site-v3/src/lib/archive-contracts.mjs)）。

---

## 1. 档案编号分配规则（Accession ID Rules）

编号一旦公开即永久固定，不得随日期排序变动，亦不得重用或擅自改派。

| 展区 / 类型 | 正式公开序列 | 开发测试保留段（`fixture: true`） | 规则与参考记录 |
|---|---|---|---|
| **手稿 Notes** | `N-0001` – `N-8999` | `N-9001` – `N-9999` | 正式内容严禁使用 `9000+`；测试样例严禁占用 `< 9000`（`DEC-010`） |
| **作品 Projects** | `P-0001` – `P-8999` | `P-9001` – `P-9999` | 同上 |
| **实验室 Lab** | `L-0001` – `L-0006`, `L-0008`, `L-0009+` | — | `L-0007` 永久保留给 `typeofpsnlty`（`COMPATIBILITY_ACCESSIONS`，`DEC-008`）；新增工具自 `L-0009` 起顺序分配 |
| **后续展区 (v3.1)** | `G-0001+`（影像馆）、`M-0001+`（陈列馆） | — | v3.0 阶段预留，暂不生成页面 |
| **已退役占位 ID** | `note-01`, `note-02`, `note-03` | — | PR #1 退役占位 slug，永久禁止用作生产 slug/alias，访问 `#/notes/note-01` 统一解析为 HTTP 404（`DEC-004`） |

---

## 2. 文件格式、目录结构与课程组织

- **支持格式**：Astro 内容集合通过 `glob({ pattern: '**/*.md' })` 仅加载 `.md` 文件。若目录内混入 `.mdx`、`.txt` 或未受支持的格式，校验脚本将直接报错阻断，避免文章被静默忽略。
- **数学手稿课程与章节组织**：
  - 允许在 `src/content/notes/` 下按课程建子目录，例如：`src/content/notes/real-analysis/ch01-metric-spaces.md`。
  - 在 frontmatter 中显式填写 `course`、`series`、`chapter`（正整数）、`chapterTitle` 与 `order`，详情页元数据栏（[ReadingLayout.astro](file:///Users/liuliyuan/Developer/kingvamp-site-v3/src/layouts/ReadingLayout.astro)）与目录索引页（[notes/index.astro](file:///Users/liuliyuan/Developer/kingvamp-site-v3/src/pages/notes/index.astro)）会自动呈现课程/章节标识。
- **数学公式规范**：
  - Markdown 正文默认使用 `$...$` 与 `$$...$$`，由 `remark-math` + `rehype-katex` 在构建期静态渲染。
  - 若从含 `\(...\)` 或 `\[...\]` 的外部 TeX/笔记迁入，须在导入前显式转换为 `$...$` / `$$...$$` 并经浏览器检查公式溢出容器隔离效果。

---

## 3. 图像、架构图与 PDF 附件规范（含元数据隐私清理）

1. **封面契约（`cover`）**：
   - 无批准图片时**省略 `cover`**（精选与列表自动采用纯文字排版版式，绝不填假图）。
   - 正式条目的 `cover` 必须同时提供：真实存在的 `cover.src`、有意义的中文/英文描述 `alt`（校验器拒绝 `"cover"`、`"图片"` 等泛词）、`aspect`（`landscape` 或 `portrait`），以及一致的正整数 `width` / `height`（`landscape` 要求 `width >= height`，`portrait` 要求 `height >= width`），防止 CLS 布局偏移。
   - `cover.fixturePlate` 仅限 `fixture: true` 开发样例使用；正式内容禁用。
2. **图片隐私清理与尺寸准备流程**：
   - 任何本地静态图片建议放入 `public/assets/notes/` 或 `public/assets/projects/<slug>/`（优先 `.webp` / `.png` / `.svg`，公开项目架构图亦可附于正文内配合说明）。
   - 入库前必须清理全部 EXIF / GPS / 相机序列号 / 编辑者用户名元数据：
     ```bash
     # 保留方向标签并剥离全部其余元数据（建议操作于待导入副本）
     exiftool -all= -TagsFromFile @ -Orientation -overwrite_original path/to/image.webp
     # 核验仅剩基础尺寸与色彩配置，无 GPS / SerialNumber / Artist 字段
     exiftool -G1 -a -s path/to/image.webp
     ```
3. **PDF 附件安全边界（`pdfUrl`）**：
   - 仅当 PDF 已核实无私密批注或个人身份信息且获批公开时才可放入 `public/assets/notes/<slug>.pdf` 或填外部 `https://` 链接。
   - **草稿禁止入 `public/`**：`visibility: draft` 或 `fixture: true` 的条目严禁引用 `public/` 内的本地图片或 PDF（防止 Astro 原样将 `public/` 文件复制到生产 `dist/`）。

---

## 4. 使用模板与安全试运行导入（Dry-Run Importer）

仓库在 `docs/templates/` 提供三份受控模版（位于内容目录之外，绝不会进入构建产物）：

- 手稿模版：[note.template.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/templates/note.template.md)
- 作品模版：[project.template.md](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/templates/project.template.md)
- 编辑配置模版：[editorial-config.template.ts](file:///Users/liuliyuan/Developer/kingvamp-site-v3/docs/templates/editorial-config.template.ts)

### 导入操作步骤

1. 在仓库外或临时暂存区复制模版并撰写经 Owner 审核的 Markdown 正文。
2. 先运行 **Dry-Run 导入检查**（默认只读、不修改任何现有文件）：
   ```bash
   # 校验单篇手稿候选文件并预览建议目标路径及下一可用 ID
   npm run import:dry-run -- --collection notes --file /path/to/draft-note.md

   # 校验待导入图片或 PDF 附件的安全后缀、尺寸及文件名敏感词
   npm run import:dry-run -- --asset /path/to/diagram.webp --target assets/projects/my-proj/diagram.webp
   ```
3. 检查 dry-run 报告输出无误后，再添加 `--write` 将文件安全落盘（若目标已存在则拒绝覆盖），随后执行完整校验链：
   ```bash
   npm run validate:content
   npm run build && npm run verify:dist
   ```
4. **严格禁令**：禁止自动抓取本地笔记库、服务端配置、密钥、未公开仓库信息或从对话历史推测填充个人信息。
