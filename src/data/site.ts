export interface NavItem {
  label: string;
  href: string;
}

export interface LabToolEntry {
  archiveId: string;
  slug: string;
  title: string;
  type: string;
  maintenanceStatus: 'active' | 'maintenance' | 'experimental' | 'retired';
  availability: 'not-monitored' | 'unknown';
  summary: string;
  launchHref?: string;
  repoUrl?: string;
  migrationNote: string;
}

export interface PreservedServiceEntry {
  id: string;
  title: string;
  route: string;
  kind: string;
  availability: 'not-monitored';
  summary: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  summary: string;
  items: string[];
}

export const BRAND = {
  wordmark: 'Kingvamp.asia',
  domain: 'kingvamp.asia',
  zhSubtitle: '个人数字档案馆',
  enSubtitle: 'PERSONAL DIGITAL ARCHIVE',
  editionMark: 'VOL. III',
  defaultDescription: 'Kingvamp.asia — 个人数字档案馆，收录手稿、项目作品与实验室工具。',
};

export const PRIMARY_NAV: NavItem[] = [
  { label: '首页', href: '/' },
  { label: '手稿', href: '/notes/' },
  { label: '作品', href: '/projects/' },
  { label: '实验室', href: '/lab/' },
  { label: '关于', href: '/about/' },
];

export const FOOTER_NAV: NavItem[] = [
  { label: '基础设施', href: '/infrastructure/' },
  { label: '更新日志', href: '/changelog/' },
];

export const CATEGORY_LABELS: Record<string, string> = {
  mathematics: '数学',
  computing: '计算机',
  architecture: '架构',
  research: '研究',
  tools: '工具',
};

export const LAB_TOOLS: LabToolEntry[] = [
  {
    archiveId: 'L-0001',
    slug: 'resume-builder',
    title: '本地简历生成器',
    type: '网页工具',
    maintenanceStatus: 'maintenance',
    availability: 'not-monitored',
    summary: '结构化填写并实时预览 A4 排版，支持本地保存草稿与导出 PDF。',
    migrationNote: '待安全审核与资产迁移，当前主站暂未挂载静态文件。',
  },
  {
    archiveId: 'L-0002',
    slug: 'kv-workspace',
    title: 'KV Workspace',
    type: '浏览器扩展',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '提供书签分组、文本导入导出与网页辅助工具的侧边栏扩展。',
    migrationNote: '待打包校验后接入公开下载说明。',
  },
  {
    archiveId: 'L-0003',
    slug: 'poem-index',
    title: '随机诗句索引',
    type: '网页工具',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '按主题与情绪筛选、随机抽取并复制本地诗句条目。',
    migrationNote: '待从历史实验室目录迁移静态前端。',
  },
  {
    archiveId: 'L-0004',
    slug: 'hitman-wiki',
    title: 'Hitman Wiki 中文知识库',
    type: '专题资料整理',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '系统整理系列任务、人物、组织与地点档案的静态中文资料库。',
    migrationNote: '待确认内容许可与静态资源清单后迁移。',
  },
  {
    archiveId: 'L-0005',
    slug: 'cumcm-workflow',
    title: 'CUMCM 全流程工作流',
    type: '开源工作流',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '面向数学建模竞赛的核验、实验记录、证据链审计与论文骨架规范。',
    migrationNote: '待核验目标公开仓库地址后补充外部链接。',
  },
  {
    archiveId: 'L-0006',
    slug: 'exif-editor',
    title: 'EXIF 信息编辑器',
    type: '摄影元数据工具',
    maintenanceStatus: 'experimental',
    availability: 'not-monitored',
    summary: '在浏览器本地读取、编辑并导出照片 EXIF 信息。',
    migrationNote: '静态资源体积较大且依赖现有地理接口兼容性，待 WP5 专项核验。',
  },
  {
    archiveId: 'L-0008',
    slug: 'kingvamp-site-mcp',
    title: '站点辅助索引服务',
    type: '本地辅助工具',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '用于受控检索站点内容索引与检查本地构建规范的辅助工具。',
    migrationNote: '仅保留公开说明条目，不含内部运行路径。',
  },
];

export const PRESERVED_SERVICES: PreservedServiceEntry[] = [
  {
    id: 'math',
    title: '数学讲义阅读入口',
    route: '/math/',
    kind: '独立静态应用',
    availability: 'not-monitored',
    summary: '既有阅读前端路径，在主站重构期间保持原样保留。',
  },
  {
    id: 'mathnotes',
    title: '课程讲义目录',
    route: '/mathnotes/',
    kind: '独立资源目录',
    availability: 'not-monitored',
    summary: '既有学科讲义与归档目录边界，不与主站静态根目录混写。',
  },
  {
    id: 'tarot',
    title: '交互式占卜前端',
    route: '/tarot/',
    kind: '独立应用',
    availability: 'not-monitored',
    summary: '既有独立前端与接口边界，维持原路径运行。',
  },
  {
    id: 'ent',
    title: 'ENT 独立子域',
    route: 'https://ent.kingvamp.asia/',
    kind: '独立虚拟主机',
    availability: 'not-monitored',
    summary: '独立子域边界，与主域名静态输出完全隔离。',
  },
];

export const RETIRED_PLACEHOLDER_SLUGS = ['note-01', 'note-02', 'note-03'] as const;

export interface CompatibilityAccession {
  archiveId: string;
  slug: string;
  route: string;
  visibility: 'unpublished';
  note: string;
}

/**
 * Restored non-public accession identities preserved for compatibility without exposing public UI links.
 * L-0007 was originally assigned to typeofpsnlty in PR #1 (e43e5c0) and is preserved permanently here.
 */
export const COMPATIBILITY_ACCESSIONS: CompatibilityAccession[] = [
  {
    archiveId: 'L-0007',
    slug: 'typeofpsnlty',
    route: '/test/typeofpsnlty/',
    visibility: 'unpublished',
    note: 'Restored original PR #1 accession ID L-0007 for legacy typeofpsnlty app; route preserved outside public Lab UI.',
  },
];

export interface CompatibilityBoundary {
  path: string;
  exposure: 'public-preserved' | 'compatibility-preserved' | 'private-boundary';
  note: string;
}

/**
 * Sanitized route boundaries that must remain untouched by static site builds/deploys.
 * Entries marked `private-boundary` or `compatibility-preserved` are NOT rendered in public navigation.
 */
export const COMPATIBILITY_BOUNDARIES: CompatibilityBoundary[] = [
  { path: '/math/', exposure: 'public-preserved', note: 'Existing MathReader static frontend' },
  { path: '/mathnotes/', exposure: 'public-preserved', note: 'Existing course PDF catalogue directory' },
  { path: '/tarot/', exposure: 'public-preserved', note: 'Existing interactive frontend boundary' },
  { path: 'https://ent.kingvamp.asia/', exposure: 'public-preserved', note: 'Independent virtual host boundary' },
  { path: '/test/typeofpsnlty/', exposure: 'compatibility-preserved', note: 'Preserved legacy test app path; not assigned an L-000x Lab ID unless promoted' },
  { path: '/content/', exposure: 'compatibility-preserved', note: 'Existing data boundary preserved outside Astro build root' },
  { path: '/api/', exposure: 'compatibility-preserved', note: 'Existing backend API route prefix' },
];

export const LEGACY_HASH_STATIC_MAP: Record<string, string> = {
  '/': '/',
  '/notes': '/notes/',
  '/tools': '/lab/',
  '/services': '/infrastructure/',
  '/about': '/about/',
};

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: 'v3.0-wp1',
    date: '2026-12-10',
    summary: '架构基线重构（WP1 — Architecture Foundation）',
    items: [
      '由单页 Hash SPA 迁移为 Astro 原生多页面静态路由（/、/notes/、/projects/、/lab/、/about/、/infrastructure/、/changelog/、/404.html）。',
      '引入标准档案内容模型（notes 与 projects），在构建期过滤 draft 条目并支持 KaTeX 数学公式静态渲染。',
      '实现旧版 Hash 路由兼容器与公开元数据、Canonical 链接及 404 处理。',
      '移除公开静态产物中的内部主机信息、未授权联系信息及模拟遥测字段。',
    ],
  },
];
