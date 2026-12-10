export interface PublicContact {
  label: string;
  value: string;
  href: string;
}

export interface NowItem {
  title: string;
  description: string;
}

export interface NowDispatch {
  updatedAt: string | null;
  items: Array<string | NowItem>;
}

export interface AboutCollectionItem {
  title: string;
  description: string;
}

export interface AboutSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  items?: AboutCollectionItem[];
  signature?: string;
}

export interface PersonalIntroduction {
  headline: string;
  paragraphs: string[];
  sections?: AboutSection[];
}

export interface CollectionMeta {
  key: 'notes' | 'projects' | 'lab' | 'about';
  title: string;
  href: string;
  description: string;
}

export interface ColophonConfig {
  note: string;
  copyright: string;
}

export interface ArchiveEditorialConfig {
  releaseId?: string;
  approvalDate?: string;
  approvalStatus: 'pending-owner-input' | 'dev-fixture' | 'approved';
  author?: string;
  foreword: {
    kicker: string;
    heading: string;
    body?: string;
    paragraphs: string[];
    signature?: string;
  };
  now: NowDispatch;
  personalIntro: PersonalIntroduction | null;
  publicContacts: PublicContact[];
  collections: CollectionMeta[];
  colophon: ColophonConfig;
  featuredIds: string[];
}

/**
 * Clean production configuration — Authoritative Editorial Release 001 (ER-001).
 * Source: docs/editorial/RELEASE-001.md (Owner Approved: 2026-12-10).
 * Public contacts remain empty (`[]`) per ER-001 §6; Gallery & Museum remain deferred.
 */
export const APPROVED_ARCHIVE_CONFIG: ArchiveEditorialConfig = {
  releaseId: 'ER-001',
  approvalDate: '2026-12-10',
  approvalStatus: 'approved',
  author: 'Lucian Liu',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '一座持续生长的个人档案馆。',
    paragraphs: [
      '这里收录我的数学手稿、技术实践、个人作品，以及生活中值得保存的事物。',
      '我希望将零散的知识与经历整理为可以回顾、检索和不断修订的档案。它们未必成熟或完整，却记录着理解逐渐深入、想法逐渐成形的过程。',
      '这座档案馆没有预设的终点。',
    ],
    signature: '— Lucian Liu',
  },
  now: {
    updatedAt: '2026-12-10',
    items: [
      {
        title: '数学',
        description: '推进数学分析、抽象代数与常微分方程的学习及知识整理。',
      },
      {
        title: '计算与人工智能',
        description: '探索本地语言模型部署、推理服务与个人 AI 基础设施。',
      },
      {
        title: '数字档案馆',
        description: '建设 Kingvamp.asia v3，完善长期内容归档与阅读体系。',
      },
      {
        title: '应用开发',
        description: '学习 Swift 与 SwiftUI，探索独立应用的设计与实现。',
      },
    ],
  },
  personalIntro: {
    headline: '关于 Kingvamp.asia',
    paragraphs: [
      '我是 Lucian Liu，一名信息与计算科学专业的本科生。',
    ],
    sections: [
      {
        id: 'about-site',
        heading: '关于 Kingvamp.asia',
        paragraphs: [
          '我是 Lucian Liu，一名信息与计算科学专业的本科生。',
          '我的学习以数学为基础，目前的兴趣主要集中在计算机科学、人工智能、数据科学及其交叉应用。我关注理论本身的严谨性，也希望通过编程、实验和实际项目理解理论能够解决的问题。',
          '在专业学习之外，我对软件开发、计算机硬件、摄影与数字基础设施同样感兴趣。这些领域构成了我认识世界与开展实践的不同方式。',
        ],
      },
      {
        id: 'about-archive',
        heading: '关于这座档案馆',
        paragraphs: [
          'Kingvamp.asia 是我独立维护的个人数字档案馆，用于整理和保存学习、实践与生活中的长期积累。',
          '这里既收录相对完整的作品，也保留尚在发展中的思考；既记录成功的实践，也记录需要重新审视的设计决策与技术尝试。',
          '我更希望它是一份持续修订的个人档案，而非一份只展示最终成果的履历。',
        ],
      },
      {
        id: 'about-collections',
        heading: '馆藏',
        items: [
          {
            title: '手稿 · Notes',
            description: '数学学习笔记、理论推导、计算机技术与专题思考。',
          },
          {
            title: '作品 · Projects',
            description: '软件开发、数学建模、科研探索及其他具有独立目标的实践项目。',
          },
          {
            title: '实验室 · Laboratory',
            description: '独立网页工具、交互实验与具有探索性质的应用。',
          },
          {
            title: '影像馆 · Gallery',
            description: '摄影作品与视觉记录。（筹备中）',
          },
          {
            title: '陈列馆 · Museum',
            description: '电子设备、个人收藏及其使用历史。（筹备中）',
          },
        ],
      },
      {
        id: 'about-practice',
        heading: '关于记录',
        paragraphs: [
          '我重视准确性、可验证性与独立思考。相比于迅速得出结论，我更愿意理解结论成立的条件、推导过程以及它的适用边界。',
          '这也是我维护这座档案馆的原因：让知识有所归属，让实践留下记录，让过去的思考能够被重新阅读。',
        ],
        signature: '— Lucian Liu',
      },
    ],
  },
  publicContacts: [],
  collections: [
    {
      key: 'notes',
      title: '手稿',
      href: '/notes/',
      description: '数学、计算机与个人思考的文字记录。',
    },
    {
      key: 'projects',
      title: '作品',
      href: '/projects/',
      description: '从想法到实现，记录项目的构思、过程与成果。',
    },
    {
      key: 'lab',
      title: '实验室',
      href: '/lab/',
      description: '网页工具、交互应用与尚在探索中的实验。',
    },
    {
      key: 'about',
      title: '关于',
      href: '/about/',
      description: '关于作者、档案馆及其记录原则。',
    },
  ],
  colophon: {
    note: '记录知识、创造与经历。',
    copyright: '© 2026 Lucian Liu',
  },
  featuredIds: ['P-0001'],
};

/**
 * Development-only fixture configuration (excluded from clean production builds).
 */
export const DEV_FIXTURE_ARCHIVE_CONFIG: ArchiveEditorialConfig = {
  ...APPROVED_ARCHIVE_CONFIG,
  approvalStatus: 'dev-fixture',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '一座持续生长的个人档案馆。',
    paragraphs: [
      '当前处于开发预览模式，以下精选展陈与最近入档数据均来自开发测试样例（Dev Fixtures），clean 生产构建仅收录经审定内容。',
    ],
    signature: '— Lucian Liu',
  },
  now: {
    updatedAt: '2026-12-10',
    items: [
      {
        title: '数学（Dev Fixture）',
        description: '验证精选展陈、横竖版几何封面与最近入档截断边界。',
      },
      {
        title: '数字档案馆（Dev Fixture）',
        description: '开发预览模式运行中，不影响正式 Clean 生产产物。',
      },
    ],
  },
  featuredIds: ['P-9001', 'N-9001', 'N-9003'],
};
