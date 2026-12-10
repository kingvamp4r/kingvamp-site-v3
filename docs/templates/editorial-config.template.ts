import type { ArchiveEditorialConfig } from '../../src/data/editorial-config';

/**
 * Owner-Approved Editorial Configuration Template.
 * Fill with Owner-reviewed copy and reference/sync with `APPROVED_ARCHIVE_CONFIG`
 * in `src/data/editorial-config.ts`.
 *
 * Contract rules enforced by `npm run validate:content`:
 * 1. `foreword.heading` MUST NOT duplicate `BRAND.zhSubtitle` ("个人数字档案馆").
 * 2. When `approvalStatus` is `'approved'`, all `featuredIds` MUST exist as `visibility: 'public'` & `fixture: false` entries.
 * 3. `now.items` non-empty requires a valid ISO 8601 `now.updatedAt` (`YYYY-MM-DD`).
 * 4. All `publicContacts[].href` MUST use `https:`, `http:`, `mailto:`, or safe single-slash `/...` routes.
 */
export const OWNER_APPROVED_EDITORIAL_TEMPLATE: ArchiveEditorialConfig = {
  releaseId: 'ER-001',
  approvalDate: 'YYYY-MM-DD',
  approvalStatus: 'approved',
  author: 'Lucian Liu',
  foreword: {
    kicker: '卷首语 · FOREWORD',
    heading: '填写与“个人数字档案馆”不重复的卷首标题',
    paragraphs: [
      '在此填写经 Owner 审定的卷首语段落一。',
      '在此填写经 Owner 审定的卷首语段落二。',
    ],
    signature: '— Lucian Liu',
  },
  now: {
    updatedAt: 'YYYY-MM-DD',
    items: [
      { title: '主题一', description: '近期进展说明一。' },
      { title: '主题二', description: '近期进展说明二。' },
    ],
  },
  personalIntro: {
    headline: '关于维护者与档案馆说明',
    paragraphs: [
      '经 Owner 审核的公开简介（禁止包含未经授权的院校名称、私密联系信息或内部主机信息）。',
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
  featuredIds: ['P-0001', 'N-0001'],
};
