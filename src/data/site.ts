export interface ToolEntry {
  id: string;
  slug: string;
  name: string;
  zhName: string;
  type: string;
  status: 'ACTIVE' | 'MAINTENANCE' | 'EXPERIMENTAL';
  migrationState: 'READY' | 'NEEDS_API_CHECK' | 'REPO_LINK';
  sourcePath: string;
  targetRoute: string;
  summary: string;
  notes?: string;
}

export interface ServiceEntry {
  id: string;
  name: string;
  route: string;
  port?: number;
  kind: 'Static + API' | 'Static' | 'FastAPI' | 'Proxy' | 'Virtual Host';
  status: 'ONLINE' | 'RESERVED';
  summary: string;
}

export const SITE_META = {
  domain: 'kingvamp.asia',
  issue: 'VOL. III · [EDITION PLACEHOLDER]',
  location: '[LOCATION PLACEHOLDER]',
  title: 'Kingvamp Asia',
  subtitle: '[副标题占位符 — 这里用来写一句话站点定位、写作方向与索引说明。]',
  author: {
    name: '[AUTHOR]',
    zhName: '[作者代称]',
    handle: '[handle placeholder]',
    affiliation: '[location / affiliation placeholder]',
    now: '[当前动态占位符 — 这里后续用来填写近况、正在读的书、正在做的项目或站点更新说明。]',
  },
  contacts: [
    { label: 'MAIL / 01', value: '[primary-email@example.com]', href: '#/about', note: '[contact route 01]' },
    { label: 'MAIL / 02', value: '[secondary-email@example.com]', href: '#/about', note: '[contact route 02]' },
    { label: 'LINK / 03', value: '[external-profile-url]', href: '#/about', note: '[external link placeholder]' },
  ],
};

export const TOOLS_REGISTRY: ToolEntry[] = [
  {
    id: 'L-0001',
    slug: 'resume-builder',
    name: 'Resume Builder',
    zhName: 'Tool 01 · [工具名称占位]',
    type: 'Web Tool',
    status: 'MAINTENANCE',
    migrationState: 'READY',
    sourcePath: 'v2/lab/resume-builder/',
    targetRoute: '/tools/resume-builder/',
    summary: '[工具简介占位符 — 原 v2/lab/resume-builder 迁移条目，后续可补充实际使用说明。]',
  },
  {
    id: 'L-0002',
    slug: 'kv-workspace',
    name: 'KV Workspace',
    zhName: 'Tool 02 · [工具名称占位]',
    type: 'Browser Extension',
    status: 'ACTIVE',
    migrationState: 'READY',
    sourcePath: 'v2/lab/kv-workspace/',
    targetRoute: '/tools/kv-workspace/',
    summary: '[工具简介占位符 — 原 v2/lab/kv-workspace 迁移条目，后续可补充功能说明与下载链接。]',
  },
  {
    id: 'L-0003',
    slug: 'poem-index',
    name: 'Poem Index',
    zhName: 'Tool 03 · [工具名称占位]',
    type: 'Web Tool',
    status: 'ACTIVE',
    migrationState: 'READY',
    sourcePath: 'v2/lab/poem-index/',
    targetRoute: '/tools/poem-index/',
    summary: '[工具简介占位符 — 原 v2/lab/poem-index 迁移条目，后续可补充简介。]',
  },
  {
    id: 'L-0004',
    slug: 'hitman-wiki',
    name: 'Hitman Wiki CN',
    zhName: 'Tool 04 · [工具名称占位]',
    type: 'Knowledge Base',
    status: 'ACTIVE',
    migrationState: 'READY',
    sourcePath: 'v2/lab/hitman-wiki/',
    targetRoute: '/tools/hitman-wiki/',
    summary: '[工具简介占位符 — 原 v2/lab/hitman-wiki 迁移条目，后续可补充条目说明。]',
  },
  {
    id: 'L-0005',
    slug: 'cumcm-workflow',
    name: 'CUMCM Workflow',
    zhName: 'Tool 05 · [工具名称占位]',
    type: 'Workflow',
    status: 'ACTIVE',
    migrationState: 'REPO_LINK',
    sourcePath: 'v2/lab/cumcm-workflow/',
    targetRoute: '/tools/cumcm-workflow/',
    summary: '[工具简介占位符 — 原 v2/lab/cumcm-workflow 迁移条目，后续可补充仓库或发布链接。]',
  },
  {
    id: 'L-0006',
    slug: 'exif-editor',
    name: 'EXIF Editor',
    zhName: 'Tool 06 · [工具名称占位]',
    type: 'Photo Tool + API',
    status: 'EXPERIMENTAL',
    migrationState: 'NEEDS_API_CHECK',
    sourcePath: 'v2/lab/exif-editor/',
    targetRoute: '/tools/exif-editor/',
    summary: '[工具简介占位符 — 原 v2/lab/exif-editor 迁移条目，对接现网 :8787 接口。]',
    notes: '19MB static assets; keep /api/exif-editor/* compatible.',
  },
  {
    id: 'L-0007',
    slug: 'typeofpsnlty',
    name: 'Test / Quiz App',
    zhName: 'Tool 07 · [工具名称占位]',
    type: 'Web App (/test/)',
    status: 'ACTIVE',
    migrationState: 'READY',
    sourcePath: '/var/www/kingvamp/test/typeofpsnlty/',
    targetRoute: '/test/typeofpsnlty/',
    summary: '[工具简介占位符 — 对应现网 /test/typeofpsnlty/ 静态交互页。]',
  },
];

export const PRESERVED_SERVICES: ServiceEntry[] = [
  {
    id: 'math',
    name: 'Service 01 · /math/',
    route: '/math/',
    kind: 'Static',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /math/ 入口。]',
  },
  {
    id: 'mathnotes',
    name: 'Service 02 · /mathnotes/',
    route: '/mathnotes/',
    port: 8768,
    kind: 'Static + API',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /mathnotes/ 与 :8768 扫描接口。]',
  },
  {
    id: 'tarot',
    name: 'Service 03 · /tarot/',
    route: '/tarot/',
    port: 8766,
    kind: 'FastAPI',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /tarot/ 与 :8766 接口。]',
  },
  {
    id: 'monitor',
    name: 'Service 04 · /monitor/',
    route: '/monitor/',
    port: 8765,
    kind: 'Proxy',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /monitor/ 监控面板。]',
  },
  {
    id: 'mailtrack',
    name: 'Service 05 · /mailtrack/',
    route: '/mailtrack/',
    port: 8767,
    kind: 'Proxy',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /mailtrack/ 服务。]',
  },
  {
    id: 'ics_admin',
    name: 'Service 06 · /ics_admin/',
    route: '/ics_admin/',
    port: 8791,
    kind: 'Static + API',
    status: 'ONLINE',
    summary: '[服务说明占位符 — 保留现网 /ics_admin/ 与 :8791 后台。]',
  },
  {
    id: 'ent',
    name: 'Subdomain · ent.kingvamp.asia',
    route: 'https://ent.kingvamp.asia',
    kind: 'Virtual Host',
    status: 'RESERVED',
    summary: '[服务说明占位符 — 独立子域名虚拟主机入口，按需启用。]',
  },
];
