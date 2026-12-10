import type { ArchiveEditorialConfig } from '../../src/data/editorial-config';

/**
 * Owner-Approved Editorial Configuration Template.
 * Fill with Owner-reviewed copy and copy approved values into `APPROVED_ARCHIVE_CONFIG`
 * in `src/data/editorial-config.ts`.
 *
 * Contract rules enforced by `npm run validate:content`:
 * 1. `foreword.heading` MUST NOT duplicate `BRAND.zhSubtitle` ("个人数字档案馆").
 * 2. When `approvalStatus` is `'approved'`, all `featuredIds` MUST exist as `visibility: 'public'` & `fixture: false` entries.
 * 3. `now.items` non-empty requires a valid ISO 8601 `now.updatedAt` (`YYYY-MM-DD`).
 * 4. All `publicContacts[].href` MUST use `https:`, `http:`, `mailto:`, or safe single-slash `/...` routes.
 */
export const OWNER_APPROVED_EDITORIAL_TEMPLATE: ArchiveEditorialConfig = {
  approvalStatus: 'approved',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '填写与“个人数字档案馆”不重复的卷首标题',
    body: '在此填写经 Owner 审定的 80–160 汉字卷首语，概述档案馆收录方向与长期记录原则。',
  },
  now: {
    updatedAt: 'YYYY-MM-DD',
    items: [
      '近况条目一（例如：整理某课程数学手稿索引）',
      '近况条目二（例如：推进某开源工具文档与发布）',
    ],
  },
  personalIntro: {
    headline: '关于维护者与档案馆说明',
    paragraphs: [
      '第一段：经 Owner 审核的公开简介（禁止包含未经授权的姓名、学籍、邮箱或内部主机信息）。',
      '第二段：档案馆收录标准与引用原则说明。',
    ],
  },
  publicContacts: [
    // { label: 'GitHub', value: '@handle', href: 'https://github.com/handle' },
    // { label: 'Email', value: 'public@example.com', href: 'mailto:public@example.com' },
  ],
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
  featuredIds: ['P-0001', 'N-0001'],
};
