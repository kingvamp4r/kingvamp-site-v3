export interface PublicContact {
  label: string;
  value: string;
  href: string;
}

export interface NowDispatch {
  updatedAt: string | null;
  items: string[];
}

export interface PersonalIntroduction {
  headline: string;
  paragraphs: string[];
}

export interface CollectionMeta {
  key: 'notes' | 'projects' | 'lab' | 'about';
  title: string;
  href: string;
  description: string;
}

export interface ArchiveEditorialConfig {
  approvalStatus: 'pending-owner-input' | 'dev-fixture' | 'approved';
  foreword: {
    kicker: string;
    heading: string;
    body: string;
  };
  now: NowDispatch;
  personalIntro: PersonalIntroduction | null;
  publicContacts: PublicContact[];
  collections: CollectionMeta[];
  featuredIds: string[];
}

/**
 * Clean production configuration.
 * Personal intro, Now items, public contacts, and featured picks remain null/empty
 * until explicitly supplied and approved by the Owner.
 */
export const APPROVED_ARCHIVE_CONFIG: ArchiveEditorialConfig = {
  approvalStatus: 'pending-owner-input',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '手稿、作品与实验归档',
    body: '以中文为主、兼顾长期引用与安静阅读体验的个人数字档案馆，收录经审定发布的手稿、作品档案与实验室工具。',
  },
  now: {
    updatedAt: null,
    items: [],
  },
  personalIntro: null,
  publicContacts: [],
  collections: [
    {
      key: 'notes',
      title: '手稿',
      href: '/notes/',
      description: '数学推导、计算机笔记与专题长文索引。',
    },
    {
      key: 'projects',
      title: '作品',
      href: '/projects/',
      description: '项目背景、技术决策与经核实的公开成果记录。',
    },
    {
      key: 'lab',
      title: '实验室',
      href: '/lab/',
      description: '独立网页实验与工具注册表，维护状态与运行状态独立标注。',
    },
    {
      key: 'about',
      title: '关于',
      href: '/about/',
      description: '档案馆说明与经审核的公开联系渠道。',
    },
  ],
  featuredIds: [],
};

/**
 * Development-only fixture configuration (excluded from clean production builds).
 */
export const DEV_FIXTURE_ARCHIVE_CONFIG: ArchiveEditorialConfig = {
  ...APPROVED_ARCHIVE_CONFIG,
  approvalStatus: 'dev-fixture',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '手稿、作品与实验归档',
    body: '当前处于开发预览模式，以下首页七区编排、精选展陈与最近入档数据均来自开发测试样例（Dev Fixtures），正式发布前将替换为 Owner 审定内容。',
  },
  now: {
    updatedAt: '2026-12-10',
    items: [
      '完成首页七区编辑版式与核心目录重构（Dev Fixture）',
      '验证独立精选排序、横竖版几何封面及零条目降级表现（Dev Fixture）',
    ],
  },
  personalIntro: {
    headline: '关于本档案馆（Dev Fixture）',
    paragraphs: [
      '此段为开发预览模式下的结构演示文本。正式生产构建不会发布未经审核的个人简介、虚构经历或私有联系方式。',
      '待 Owner 审定并提供公开简介与联系渠道后，本页将展示经确认的个人档案说明。',
    ],
  },
  featuredIds: ['P-9001', 'N-9001', 'N-9003'],
};
