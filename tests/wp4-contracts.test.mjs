import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  validateArchiveEntries,
  validateEditorialConfig,
  validateLabAndCompatRegistries,
} from '../src/lib/archive-contracts.mjs';
import { runImportDryRun } from '../scripts/import-content.mjs';

const tempDirs = [];

function createTempRepo() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-wp4-test-'));
  tempDirs.push(rootDir);
  const notesDir = path.join(rootDir, 'src', 'content', 'notes');
  const projectsDir = path.join(rootDir, 'src', 'content', 'projects');
  const publicDir = path.join(rootDir, 'public');
  fs.mkdirSync(notesDir, { recursive: true });
  fs.mkdirSync(projectsDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });
  return { rootDir, notesDir, projectsDir, publicDir };
}

function writeMd(baseDir, relPath, frontmatterLines, body = '正文内容。\n') {
  const full = path.join(baseDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `---\n${frontmatterLines.join('\n')}\n---\n\n${body}`, 'utf8');
  return full;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('WP4 Archive Contracts Negative & Boundary Tests', () => {
  it('discovers nested course/chapter markdown recursively and rejects unsupported extensions like .mdx', () => {
    const repo = createTempRepo();
    writeMd(repo.notesDir, 'real-analysis/ch01-limits.md', [
      'archiveId: N-0001',
      'slug: ch01-limits',
      'title: 第一章 极限与连续',
      'summary: 实变与泛函分析第一章笔记。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'course: 实变与泛函分析',
      'chapter: 1',
      'chapterTitle: 极限与连续',
      'visibility: public',
      'fixture: false',
    ]);
    writeMd(repo.notesDir, 'real-analysis/unsupported.mdx', [
      'archiveId: N-0002',
      'slug: unsupported-mdx',
      'title: 不受支持的 MDX',
      'summary: 应被校验拦截。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
    ]);

    const res = validateArchiveEntries(repo);
    assert.equal(res.entries.length, 1);
    assert.ok(res.errors.some((e) => e.includes('unsupported content file') && e.includes('unsupported.mdx')));
  });

  it('rejects duplicate archive IDs, duplicate slugs, and fixtures reserving < 9000 IDs', () => {
    const repo = createTempRepo();
    writeMd(repo.notesDir, 'a.md', [
      'archiveId: N-0001',
      'slug: same-slug',
      'title: 条目 A',
      'summary: 摘要 A。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
      'fixture: true',
    ]);
    writeMd(repo.notesDir, 'b.md', [
      'archiveId: N-0001',
      'slug: same-slug',
      'title: 条目 B',
      'summary: 摘要 B。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
    ]);

    const res = validateArchiveEntries(repo);
    assert.ok(res.errors.some((e) => e.includes('cannot reserve production ID range')));
    assert.ok(res.errors.some((e) => e.includes('duplicate archiveId "N-0001"')));
    assert.ok(res.errors.some((e) => e.includes('duplicate slug "same-slug"')));
  });

  it('rejects accession reassignment attempts in lab and compatibility registries', () => {
    const tampered = validateLabAndCompatRegistries({
      labTools: [
        { archiveId: 'L-0001', slug: 'resume-builder' },
        { archiveId: 'L-0002', slug: 'kv-workspace' },
        { archiveId: 'L-0003', slug: 'poem-index' },
        { archiveId: 'L-0004', slug: 'hitman-wiki' },
        { archiveId: 'L-0005', slug: 'cumcm-workflow' },
        { archiveId: 'L-0006', slug: 'exif-editor' },
        { archiveId: 'L-0007', slug: 'kingvamp-site-mcp' },
      ],
      compatAccessions: [
        { archiveId: 'L-0008', slug: 'typeofpsnlty', visibility: 'unpublished' },
      ],
      preservedServices: [{ route: '/test/typeofpsnlty/', title: 'Test App' }],
    });

    assert.ok(tampered.errors.some((e) => e.includes('must not expose L-0007 / typeofpsnlty')));
    assert.ok(tampered.errors.some((e) => e.includes('L-0007 must remain permanently assigned to typeofpsnlty')));
    assert.ok(tampered.errors.some((e) => e.includes('L-0008') && e.includes('kingvamp-site-mcp')));
    assert.ok(tampered.errors.some((e) => e.includes('typeofpsnlty') && e.includes('PRESERVED_SERVICES')));
  });

  it('rejects invalid dates, invalid visibility, invalid categories, and ambiguous aliases', () => {
    const repo = createTempRepo();
    writeMd(repo.notesDir, 'first.md', [
      'archiveId: N-0001',
      'slug: first-note',
      'aliases: ["shared-alias"]',
      'title: 第一篇',
      'summary: 摘要。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
    ]);
    writeMd(repo.notesDir, 'bad.md', [
      'archiveId: N-0002',
      'slug: second-note',
      'aliases: ["note-01", "shared-alias", "bad/alias"]',
      'title: 异常条目',
      'summary: 摘要。',
      'publishedAt: "2026-02-30"',
      'updatedAt: "2026-01-01"',
      'category: unknown-topic',
      'visibility: private',
    ]);

    const res = validateArchiveEntries(repo);
    assert.ok(res.errors.some((e) => e.includes('invalid publishedAt "2026-02-30"')));
    assert.ok(res.errors.some((e) => e.includes('is earlier than publishedAt')));
    assert.ok(res.errors.some((e) => e.includes('invalid or unmapped category "unknown-topic"')));
    assert.ok(res.errors.some((e) => e.includes('invalid visibility "private"')));
    assert.ok(res.errors.some((e) => e.includes('retired placeholder slug')));
    assert.ok(res.errors.some((e) => e.includes('hash key "/notes/shared-alias" collides')));
    assert.ok(res.errors.some((e) => e.includes('invalid alias "bad/alias"')));
  });

  it('rejects broken, draft, and fixture-leaking relatedIds from production entries', () => {
    const repo = createTempRepo();
    writeMd(repo.notesDir, 'prod.md', [
      'archiveId: N-0001',
      'slug: prod-note',
      'title: 正式手稿',
      'summary: 引用检查。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
      'relatedIds: ["N-0001", "N-0002", "N-9001", "N-7777"]',
    ]);
    writeMd(repo.notesDir, 'draft-only.md', [
      'archiveId: N-0002',
      'slug: draft-only',
      'title: 草稿',
      'summary: 草稿条目。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: draft',
    ]);
    writeMd(repo.notesDir, 'fixture-note.md', [
      'archiveId: N-9001',
      'slug: fixture-note',
      'title: 测试样例',
      'summary: 样例。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
      'fixture: true',
    ]);

    const res = validateArchiveEntries(repo);
    assert.ok(res.errors.some((e) => e.includes('cannot self-reference "N-0001"')));
    assert.ok(res.errors.some((e) => e.includes('broken or non-public relatedId "N-0002"')));
    assert.ok(res.errors.some((e) => e.includes('production entry cannot reference dev fixture "N-9001"')));
    assert.ok(res.errors.some((e) => e.includes('broken or non-public relatedId "N-7777"')));
  });

  it('rejects missing/malformed covers, fixturePlate on production, and dimension-aspect mismatches', () => {
    const repo = createTempRepo();
    writeMd(repo.projectsDir, 'bad-cover.md', [
      'archiveId: P-0001',
      'slug: bad-cover',
      'title: 封面异常作品',
      'summary: 校验封面字段。',
      'publishedAt: "2026-12-10"',
      'category: architecture',
      'visibility: public',
      'cover:',
      '  alt: "cover"',
      '  aspect: landscape',
      '  width: 600',
      '  height: 900',
      '  fixturePlate: landscape-grid',
    ]);

    const res = validateArchiveEntries(repo);
    assert.ok(res.errors.some((e) => e.includes('generic placeholder')));
    assert.ok(res.errors.some((e) => e.includes('landscape cover dimensions (600x900) must satisfy width >= height')));
    assert.ok(res.errors.some((e) => e.includes('production entries cannot use dev-only cover.fixturePlate')));
    assert.ok(res.errors.some((e) => e.includes('production cover requires cover.src')));
  });

  it('rejects unsafe URLs, leaked sensitive canaries, and draft/missing PDF/image asset boundaries', () => {
    const repo = createTempRepo();
    fs.writeFileSync(path.join(repo.publicDir, 'notes.txt'), 'not a pdf', 'utf8');

    writeMd(repo.notesDir, 'unsafe-draft.md', [
      'archiveId: N-0001',
      'slug: unsafe-draft',
      'title: 附件与 URL 测试',
      'summary: 测试非法 URL 与公共附件泄漏。',
      'publishedAt: "2026-12-10"',
      'category: computing',
      'visibility: draft',
      'pdfUrl: "/notes.txt"',
      'cover:',
      '  src: "javascript:alert(1)"',
      '  alt: "示意图描述"',
      '  aspect: landscape',
      '  width: 800',
      '  height: 600',
    ]);
    writeMd(repo.notesDir, 'missing-pdf.md', [
      'archiveId: N-0002',
      'slug: missing-pdf',
      'title: 缺失 PDF 与私有 Canary 泄漏',
      'summary: 测试公开边界。',
      'publishedAt: "2026-12-10"',
      'category: computing',
      'visibility: public',
      'pdfUrl: "/assets/notes/missing.pdf"',
    ], '包含禁词 wyse3040 与 //evil.example\n');
    writeMd(repo.projectsDir, 'unsafe-repo.md', [
      'archiveId: P-0001',
      'slug: unsafe-repo',
      'title: 非法项目 URL',
      'summary: 检查 repoUrl 与 demoUrl。',
      'publishedAt: "2026-12-10"',
      'category: architecture',
      'visibility: public',
      'repoUrl: "data:text/html,<script>alert(1)</script>"',
      'demoUrl: "//evil.example/demo"',
    ]);

    const res = validateArchiveEntries(repo);
    assert.ok(res.errors.some((e) => e.includes('draft or fixture entries must not reference static public/ files')));
    assert.ok(res.errors.some((e) => e.includes('unsafe cover.src')));
    assert.ok(res.errors.some((e) => e.includes('not found in public/')));
    assert.ok(res.errors.some((e) => e.includes('matched sensitive pattern')));
    assert.ok(res.errors.some((e) => e.includes('unsafe repoUrl')));
    assert.ok(res.errors.some((e) => e.includes('unsafe demoUrl')));
  });

  it('rejects invalid editorial config states, duplicated foreword heading, and invalid approved featuredIds', () => {
    const publicProd = new Set(['N-0001']);
    const publicFixtures = new Set(['P-9001']);

    const badPending = validateEditorialConfig({
      config: {
        approvalStatus: 'pending-owner-input',
        foreword: { heading: '个人数字档案馆', body: 'ok' },
        now: { updatedAt: '2026-12-10', items: ['leaked'] },
        personalIntro: { headline: 'x', paragraphs: ['y'] },
        publicContacts: [{ label: 'Bad', value: 'x', href: 'javascript:void(0)' }],
        featuredIds: ['N-0001'],
      },
      publicProductionIds: publicProd,
      publicFixtureIds: publicFixtures,
      brandZhSubtitle: '个人数字档案馆',
    });

    assert.ok(badPending.errors.some((e) => e.includes('must not duplicate masthead subtitle')));
    assert.ok(badPending.errors.some((e) => e.includes('personalIntro === null')));
    assert.ok(badPending.errors.some((e) => e.includes('now empty')));
    assert.ok(badPending.errors.some((e) => e.includes('publicContacts empty')));
    assert.ok(badPending.errors.some((e) => e.includes('featuredIds empty')));
    assert.ok(badPending.errors.some((e) => e.includes('unsafe public contact href')));

    const badApproved = validateEditorialConfig({
      config: {
        approvalStatus: 'approved',
        foreword: { heading: '手稿、作品与实验归档', body: 'ok' },
        now: { updatedAt: '2026-12-10', items: ['ok'] },
        personalIntro: null,
        publicContacts: [],
        featuredIds: ['P-9001', 'N-0404'],
      },
      publicProductionIds: publicProd,
      publicFixtureIds: publicFixtures,
      brandZhSubtitle: '个人数字档案馆',
    });

    assert.ok(badApproved.errors.some((e) => e.includes('cannot include dev fixture "P-9001"')));
    assert.ok(badApproved.errors.some((e) => e.includes('invalid or non-public archiveId "N-0404"')));
  });

  it('dry-run importer validates candidates safely without mutating the repository', () => {
    const repo = createTempRepo();
    const candidateFile = path.join(repo.rootDir, 'candidate.md');
    fs.writeFileSync(
      candidateFile,
      [
        '---',
        'archiveId: N-0001',
        'slug: real-analysis-intro',
        'title: 实变与泛函分析导论',
        'summary: 真实手稿导入预检测试。',
        'publishedAt: "2026-12-10"',
        'category: mathematics',
        'course: real-analysis',
        'chapter: 1',
        'visibility: draft',
        'fixture: false',
        '---',
        '',
        '正文测试。',
      ].join('\n'),
      'utf8'
    );

    const report = runImportDryRun(
      { collection: 'notes', file: candidateFile, 'dry-run': true },
      { rootDir: repo.rootDir }
    );
    assert.equal(report.mode, 'dry-run');
    assert.deepEqual(report.errors, []);
    assert.equal(report.suggestedNextProductionId, 'N-0001');
    assert.equal(report.proposedDestination, path.join('src', 'content', 'notes', 'real-analysis', 'real-analysis-intro.md'));
    assert.equal(fs.existsSync(path.join(repo.rootDir, report.proposedDestination)), false);
  });
});
