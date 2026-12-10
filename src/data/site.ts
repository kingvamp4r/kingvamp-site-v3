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
  availabilityNote: string;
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
    availabilityNote: '尚未在本站启用公开运行入口。',
  },
  {
    archiveId: 'L-0002',
    slug: 'kv-workspace',
    title: 'KV Workspace',
    type: '浏览器扩展',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '提供书签分组、文本导入导出与网页辅助工具的侧边栏扩展。',
    availabilityNote: '尚未开放公开下载入口。',
  },
  {
    archiveId: 'L-0003',
    slug: 'poem-index',
    title: '随机诗句索引',
    type: '网页工具',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '按主题与情绪筛选、随机抽取并复制本地诗句条目。',
    availabilityNote: '尚未在本站启用公开运行入口。',
  },
  {
    archiveId: 'L-0004',
    slug: 'hitman-wiki',
    title: 'Hitman Wiki 中文知识库',
    type: '专题资料整理',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '系统整理系列任务、人物、组织与地点档案的静态中文资料库。',
    availabilityNote: '尚未在本站启用公开运行入口。',
  },
  {
    archiveId: 'L-0005',
    slug: 'cumcm-workflow',
    title: 'CUMCM 全流程工作流',
    type: '开源工作流',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '面向数学建模竞赛的核验、实验记录、证据链审计与论文骨架规范。',
    repoUrl: 'https://github.com/kingvamp4r/cumcm-workflow-skill',
    availabilityNote: '可前往已核实的公开代码仓库查阅说明与发布版本。',
  },
  {
    archiveId: 'L-0006',
    slug: 'exif-editor',
    title: 'EXIF 信息编辑器',
    type: '摄影元数据工具',
    maintenanceStatus: 'experimental',
    availability: 'not-monitored',
    summary: '在浏览器本地读取、编辑并导出照片 EXIF 信息。',
    availabilityNote: '尚未在本站启用公开运行入口。',
  },
  {
    archiveId: 'L-0008',
    slug: 'kingvamp-site-mcp',
    title: '站点辅助索引服务',
    type: '辅助工具',
    maintenanceStatus: 'active',
    availability: 'not-monitored',
    summary: '用于辅助检索站点内容索引与校核构建规范的本地工具记录。',
    availabilityNote: '仅保留档案条目记录，无在线公开入口。',
  },
];

export const PRESERVED_SERVICES: PreservedServiceEntry[] = [
  {
    id: 'math',
    title: '数学讲义阅读入口',
    route: '/math/',
    kind: '独立静态应用',
    availability: 'not-monitored',
    summary: '既有的独立讲义阅读前端路径。',
  },
  {
    id: 'mathnotes',
    title: '课程讲义目录',
    route: '/mathnotes/',
    kind: '独立资源目录',
    availability: 'not-monitored',
    summary: '既有的学科讲义与归档目录。',
  },
  {
    id: 'tarot',
    title: '交互式占卜前端',
    route: '/tarot/',
    kind: '独立应用',
    availability: 'not-monitored',
    summary: '既有的独立前端应用路径。',
  },
  {
    id: 'ent',
    title: 'ENT 独立子域',
    route: 'https://ent.kingvamp.asia/',
    kind: '独立子域',
    availability: 'not-monitored',
    summary: '既有的独立子域入口。',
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
  { path: '/test/typeofpsnlty/', exposure: 'compatibility-preserved', note: 'Preserved legacy test app path (L-0007)' },
  { path: '/content/', exposure: 'compatibility-preserved', note: 'Existing data boundary preserved outside Astro build root' },
  { path: '/api/', exposure: 'compatibility-preserved', note: 'Existing backend API route prefix' },
];

export interface HistoricalIdMapping {
  historicalId: string;
  origin: string;
  currentStatus: 'retired-404' | 'reassigned-preserved' | 'migrated' | 'dev-fixture-reserved';
  resolvedIdentity: string;
  note: string;
}

/**
 * Explicit historical accession mappings & retired identifiers (`DEC-003`, `DEC-004`, `DEC-008`, `DEC-010`).
 */
export const HISTORICAL_ID_MAPPINGS: HistoricalIdMapping[] = [
  {
    historicalId: 'note-01 / note-02 / note-03',
    origin: 'PR #1 legacy placeholder slugs',
    currentStatus: 'retired-404',
    resolvedIdentity: 'HTTP 404 (/archive-not-found/)',
    note: 'Retired WP1 placeholder slugs; permanently rejected as production slugs/aliases and resolved to HTTP 404.',
  },
  {
    historicalId: 'L-0007 (historical ambiguity)',
    origin: 'v2 lab vs PR #1 vs PR #2',
    currentStatus: 'reassigned-preserved',
    resolvedIdentity: 'L-0007 -> typeofpsnlty (unpublished); L-0008 -> kingvamp-site-mcp',
    note: 'L-0007 permanently restored to typeofpsnlty outside public Lab UI; kingvamp-site-mcp assigned L-0008.',
  },
  {
    historicalId: 'N-9001..N-9999 / P-9001..P-9999',
    origin: 'WP4 dev-fixture isolation policy',
    currentStatus: 'dev-fixture-reserved',
    resolvedIdentity: 'Dev/Test fixtures only (excluded from clean production)',
    note: 'Reserved 9000+ numeric band so development fixtures never occupy or conflict with N-0001..N-8999 or P-0001..P-8999.',
  },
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
    version: 'v3.0-wp4',
    date: '2026-12-10',
    summary: '档案契约校验、编排细节微调与首批馆藏导入准备',
    items: [
      '完善精选档案与移动端图文密度，去除展区索引与基础设施列表中的冗余原始路径标识。',
      '确立永久编号（9000+ 仅供测试样例，不占用正式 N-0001 / P-0001 序列）、附件安全边界及课程章节支持。',
      '建立 Markdown 前言模版、编辑配置模版、图像隐私清理说明与首批馆藏待审清单。',
    ],
  },
  {
    version: 'v3.0-wp3',
    date: '2026-12-10',
    summary: '首页七区编排与核心目录完善',
    items: [
      '重构首页为七区档案布局，确立独立精选展陈并区分最近入档与展区索引版式。',
      '建立结构化内容配置源，将个人简介、近况与精选顺序与页面模版解耦。',
      '完善手稿、作品、实验室、关于、基础设施及更新日志页面的差异化呈现。',
    ],
  },
  {
    version: 'v3.0-wp2',
    date: '2026-12-10',
    summary: 'Editorial Archive 设计系统与无障碍规范',
    items: [
      '确立 Paper / Noir / System 三态语义色彩、中文长文排版尺度与 12/8/4 响应式栅格。',
      '补充插图版式（FigurePlate）、定理/定义/证明块（TheoremBlock）与开发样本视图。',
    ],
  },
  {
    version: 'v3.0-wp1',
    date: '2026-12-10',
    summary: '静态多页架构基线',
    items: [
      '由单页 Hash 模式迁移为多页面原生静态路由，引入档案内容集合与构建期 KaTeX 公式渲染。',
      '保留旧版 Hash 路由兼容跳转及 404 处理。',
    ],
  },
];
