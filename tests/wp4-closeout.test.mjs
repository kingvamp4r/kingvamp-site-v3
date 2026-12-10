import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  isSafeContactHref,
  isSafeHttpUrl,
  isSafeInternalRoute,
  isSafePublicAssetPath,
  isSafeUrl,
  validateArchiveEntries,
} from '../src/lib/archive-contracts.mjs';
import { verifyDistOutput } from '../src/lib/dist-verifier.mjs';
import { runImportDryRun } from '../scripts/import-content.mjs';

const REPO_ROOT = process.cwd();
const tempDirs = [];

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeMd(baseDir, relPath, frontmatterLines, body = '正文内容。\n') {
  const full = path.join(baseDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `---\n${frontmatterLines.join('\n')}\n---\n\n${body}`, 'utf8');
  return full;
}

function copyTree(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  if (!fs.existsSync(srcDir)) return;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const srcFull = path.join(srcDir, entry.name);
    const dstFull = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyTree(srcFull, dstFull);
    else if (entry.isFile()) fs.copyFileSync(srcFull, dstFull);
  }
}

function createSyntheticRepo(prefix = 'kv-synth-') {
  const rootDir = makeTempDir(prefix);
  const notesDir = path.join(rootDir, 'src', 'content', 'notes');
  const projectsDir = path.join(rootDir, 'src', 'content', 'projects');
  const publicDir = path.join(rootDir, 'public');
  fs.mkdirSync(notesDir, { recursive: true });
  fs.mkdirSync(projectsDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });
  return { rootDir, notesDir, projectsDir, publicDir };
}

function buildIsolatedAstroSite({ populated }) {
  const sandbox = makeTempDir(populated ? 'kv-astro-populated-' : 'kv-astro-empty-');

  fs.copyFileSync(path.join(REPO_ROOT, 'astro.config.mjs'), path.join(sandbox, 'astro.config.mjs'));
  fs.copyFileSync(path.join(REPO_ROOT, 'tsconfig.json'), path.join(sandbox, 'tsconfig.json'));
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(sandbox, 'package.json'));

  const sandboxNm = path.join(sandbox, 'node_modules');
  fs.mkdirSync(sandboxNm, { recursive: true });
  for (const entry of fs.readdirSync(path.join(REPO_ROOT, 'node_modules'), { withFileTypes: true })) {
    if (entry.name === '.astro' || entry.name === '.vite') continue;
    fs.symlinkSync(path.join(REPO_ROOT, 'node_modules', entry.name), path.join(sandboxNm, entry.name));
  }

  copyTree(path.join(REPO_ROOT, 'public'), path.join(sandbox, 'public'));
  copyTree(path.join(REPO_ROOT, 'src', 'components'), path.join(sandbox, 'src', 'components'));
  copyTree(path.join(REPO_ROOT, 'src', 'layouts'), path.join(sandbox, 'src', 'layouts'));
  copyTree(path.join(REPO_ROOT, 'src', 'lib'), path.join(sandbox, 'src', 'lib'));
  copyTree(path.join(REPO_ROOT, 'src', 'pages'), path.join(sandbox, 'src', 'pages'));
  copyTree(path.join(REPO_ROOT, 'src', 'styles'), path.join(sandbox, 'src', 'styles'));
  fs.copyFileSync(path.join(REPO_ROOT, 'src', 'content.config.ts'), path.join(sandbox, 'src', 'content.config.ts'));

  fs.mkdirSync(path.join(sandbox, 'src', 'data'), { recursive: true });
  fs.copyFileSync(
    path.join(REPO_ROOT, 'src', 'data', 'fixture-covers.ts'),
    path.join(sandbox, 'src', 'data', 'fixture-covers.ts')
  );
  fs.copyFileSync(
    path.join(REPO_ROOT, 'src', 'data', 'site.ts'),
    path.join(sandbox, 'src', 'data', 'site.ts')
  );

  const notesDir = path.join(sandbox, 'src', 'content', 'notes');
  const projectsDir = path.join(sandbox, 'src', 'content', 'projects');
  fs.mkdirSync(notesDir, { recursive: true });
  fs.mkdirSync(projectsDir, { recursive: true });

  // Include one draft canary in both empty & populated synthetic builds to prove exclusion
  writeMd(notesDir, 'draft-only.md', [
    'archiveId: N-9999',
    'slug: draft-internal-only',
    'title: CANARY_DRAFT_NEVER_PUBLISH',
    'summary: Draft entry.',
    'publishedAt: "2026-12-10"',
    'category: research',
    'visibility: draft',
    'fixture: true',
  ]);

  let approvedConfig;
  if (populated) {
    // Stage a tiny valid 1x1 PNG asset for production project cover check
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const assetDir = path.join(sandbox, 'public', 'assets', 'projects');
    fs.mkdirSync(assetDir, { recursive: true });
    fs.writeFileSync(path.join(assetDir, 'cover.png'), Buffer.from(pngBase64, 'base64'));

    writeMd(notesDir, 'real-note.md', [
      'archiveId: N-0001',
      'slug: synthetic-approved-note',
      'title: 合成批准手稿：紧致算子笔记',
      'summary: 用于验证正式入库手稿在 clean production 中的构建与校验表现。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'course: 泛函分析',
      'chapter: 1',
      'visibility: public',
      'fixture: false',
      'relatedIds: ["P-0001"]',
    ]);
    writeMd(projectsDir, 'real-project.md', [
      'archiveId: P-0001',
      'slug: synthetic-approved-project',
      'title: 合成批准作品：数字档案馆正式主页',
      'summary: 验证带有批准精选条目与实体的 clean production 构建不会误触发 verify-dist 报错。',
      'publishedAt: "2026-12-09"',
      'category: architecture',
      'visibility: public',
      'featured: true',
      'fixture: false',
      'status: active',
      'relatedIds: ["N-0001"]',
      'cover:',
      '  src: "/assets/projects/cover.png"',
      '  alt: "经过审核的合成正方形示意图"',
      '  aspect: landscape',
      '  width: 2',
      '  height: 2',
    ]);

    approvedConfig = {
      releaseId: 'ER-TEST',
      approvalDate: '2026-12-10',
      approvalStatus: 'approved',
      author: 'Lucian Liu',
      foreword: {
        kicker: '卷首语 · FOREWORD',
        heading: '一座持续生长的个人档案馆。',
        paragraphs: ['合成批准版本正文章节测试，验证非空精选档案与最近入档渲染。'],
        signature: '— Lucian Liu',
      },
      now: { updatedAt: '2026-12-10', items: [{ title: '测试', description: '合成批准近况条目' }] },
      personalIntro: { headline: '关于 Kingvamp.asia', paragraphs: ['合成个人介绍段落。'] },
      publicContacts: [],
      collections: [
        { key: 'notes', title: '手稿', href: '/notes/', description: '数学与计算机笔记。' },
        { key: 'projects', title: '作品', href: '/projects/', description: '项目记录。' },
        { key: 'lab', title: '实验室', href: '/lab/', description: '工具目录。' },
        { key: 'about', title: '关于', href: '/about/', description: '档案馆说明。' },
      ],
      colophon: { note: '记录知识、创造与经历。', copyright: '© 2026 Lucian Liu' },
      featuredIds: ['P-0001', 'N-0001'],
    };
  } else {
    approvedConfig = {
      approvalStatus: 'pending-owner-input',
      foreword: {
        kicker: '卷首语 · FOREWORD',
        heading: '手稿、作品与实验归档',
        paragraphs: ['以中文为主的个人数字档案馆。'],
      },
      now: { updatedAt: null, items: [] },
      personalIntro: null,
      publicContacts: [],
      collections: [
        { key: 'notes', title: '手稿', href: '/notes/', description: '数学与计算机笔记。' },
        { key: 'projects', title: '作品', href: '/projects/', description: '项目记录。' },
        { key: 'lab', title: '实验室', href: '/lab/', description: '工具目录。' },
        { key: 'about', title: '关于', href: '/about/', description: '档案馆说明。' },
      ],
      colophon: { note: '记录知识、创造与经历。', copyright: '© 2026 Lucian Liu' },
      featuredIds: [],
    };
  }

  fs.writeFileSync(
    path.join(sandbox, 'src', 'data', 'editorial-config.ts'),
    `export const APPROVED_ARCHIVE_CONFIG = ${JSON.stringify(approvedConfig, null, 2)};\nexport const DEV_FIXTURE_ARCHIVE_CONFIG = { ...APPROVED_ARCHIVE_CONFIG, approvalStatus: 'dev-fixture' };\n`,
    'utf8'
  );

  const astroBin = path.join(REPO_ROOT, 'node_modules', '.bin', 'astro');
  execFileSync(astroBin, ['build'], { cwd: sandbox, stdio: 'pipe' });

  const archive = validateArchiveEntries({
    rootDir: sandbox,
    notesDir,
    projectsDir,
    publicDir: path.join(sandbox, 'public'),
  });
  assert.deepEqual(archive.errors, []);

  return {
    sandbox,
    approvedConfig,
    archive,
    distResult: verifyDistOutput({
      distDir: path.join(sandbox, 'dist'),
      withFixtures: false,
      entries: archive.entries,
      approvedConfig,
    }),
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('WP4 Closeout (Gate A): Production Dist Support, Hardened Importer & URL Contracts', () => {
  it('A1: synthetic empty and populated production Astro builds both pass verifyDistOutput without leaking drafts', () => {
    const emptyRun = buildIsolatedAstroSite({ populated: false });
    assert.deepEqual(emptyRun.distResult.errors, []);
    assert.equal(emptyRun.distResult.publicProductionCount, 0);
    const emptyHome = fs.readFileSync(path.join(emptyRun.sandbox, 'dist', 'index.html'), 'utf8');
    assert.equal(/id="featured"/.test(emptyHome), false);

    const populatedRun = buildIsolatedAstroSite({ populated: true });
    assert.deepEqual(populatedRun.distResult.errors, []);
    assert.equal(populatedRun.distResult.publicProductionCount, 2);
    const populatedHome = fs.readFileSync(path.join(populatedRun.sandbox, 'dist', 'index.html'), 'utf8');
    assert.equal(/id="featured"/.test(populatedHome), true);
    assert.ok(populatedHome.includes('P-0001'));
    assert.ok(populatedHome.includes('N-0001'));
    assert.equal(fs.existsSync(path.join(populatedRun.sandbox, 'dist', 'notes', 'synthetic-approved-note', 'index.html')), true);
    assert.equal(fs.existsSync(path.join(populatedRun.sandbox, 'dist', 'notes', 'draft-internal-only', 'index.html')), false);
  });

  it('A2: hardened importer rejects baseline errors, symlinks, overwrites, and full merged archive violations', () => {
    const repo = createSyntheticRepo('kv-import-test-');
    writeMd(repo.notesDir, 'existing.md', [
      'archiveId: N-0001',
      'slug: existing-note',
      'aliases: ["shared-alias"]',
      'title: 既有手稿',
      'summary: 已存在条目。',
      'publishedAt: "2026-12-10"',
      'category: mathematics',
      'visibility: public',
    ]);

    const stagingDir = makeTempDir('kv-import-candidates-');

    // 1. Alias collision & broken relatedId rejected via merged shadow validation
    const badCandidate = path.join(stagingDir, 'bad-candidate.md');
    fs.writeFileSync(
      badCandidate,
      [
        '---',
        'archiveId: N-0002',
        'slug: new-candidate',
        'aliases: ["shared-alias"]',
        'title: 候选冲突测试',
        'summary: 测试合并校验。',
        'publishedAt: "2026-12-10"',
        'category: mathematics',
        'visibility: public',
        'relatedIds: ["N-0999"]',
        'cover:',
        '  src: "/assets/missing.png"',
        '  alt: "缺失封面"',
        '  aspect: landscape',
        '  width: 800',
        '  height: 600',
        '---',
        '',
        '正文。',
      ].join('\n'),
      'utf8'
    );

    const writeRejectReport = runImportDryRun(
      { collection: 'notes', file: badCandidate, write: true },
      { rootDir: repo.rootDir }
    );
    assert.ok(writeRejectReport.errors.some((e) => e.includes('collides')));
    assert.ok(writeRejectReport.errors.some((e) => e.includes('broken or non-public relatedId')));
    assert.ok(writeRejectReport.errors.some((e) => e.includes('not found in public/')));
    assert.equal(fs.existsSync(path.join(repo.notesDir, 'new-candidate.md')), false);

    // 2. Reject symlinks as source or destination parent
    const realValid = path.join(stagingDir, 'valid-note.md');
    fs.writeFileSync(
      realValid,
      [
        '---',
        'archiveId: N-0002',
        'slug: clean-candidate',
        'title: 干净候选手稿',
        'summary: 通过全部契约校验。',
        'publishedAt: "2026-12-10"',
        'category: mathematics',
        'visibility: public',
        '---',
        '',
        '正文。',
      ].join('\n'),
      'utf8'
    );
    const symlinkSrc = path.join(stagingDir, 'link-candidate.md');
    fs.symlinkSync(realValid, symlinkSrc);
    const symReport = runImportDryRun(
      { collection: 'notes', file: symlinkSrc, write: true },
      { rootDir: repo.rootDir }
    );
    assert.ok(symReport.errors.some((e) => e.includes('cannot be a symbolic link')));

    // 3. Dry-run and write parity + exclusive non-overwrite guarantee
    const dryValid = runImportDryRun(
      { collection: 'notes', file: realValid, 'dry-run': true },
      { rootDir: repo.rootDir }
    );
    assert.deepEqual(dryValid.errors, []);
    assert.equal(fs.existsSync(path.join(repo.notesDir, 'clean-candidate.md')), false);

    const writeValid = runImportDryRun(
      { collection: 'notes', file: realValid, write: true },
      { rootDir: repo.rootDir }
    );
    assert.deepEqual(writeValid.errors, []);
    assert.equal(fs.existsSync(path.join(repo.notesDir, 'clean-candidate.md')), true);

    const overwriteAttempt = runImportDryRun(
      { collection: 'notes', file: realValid, write: true },
      { rootDir: repo.rootDir }
    );
    assert.ok(overwriteAttempt.errors.some((e) => e.includes('refusing overwrite')));

    // 4. Reject if repository baseline already has errors
    writeMd(repo.notesDir, 'broken-baseline.md', ['title: missing-required-fields']);
    const otherCandidate = path.join(stagingDir, 'valid-3.md');
    fs.writeFileSync(
      otherCandidate,
      fs.readFileSync(realValid, 'utf8').replace('N-0002', 'N-0003').replace('clean-candidate', 'third-note'),
      'utf8'
    );
    const baselineFail = runImportDryRun(
      { collection: 'notes', file: otherCandidate, 'dry-run': true },
      { rootDir: repo.rootDir }
    );
    assert.ok(baselineFail.errors.some((e) => e.includes('baseline repository error')));

    // 5. Asset importer rejects traversal / backslashes and writes valid PNG cleanly
    const cleanRepo = createSyntheticRepo('kv-asset-import-');
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const pngSrc = path.join(stagingDir, 'plate.png');
    fs.writeFileSync(pngSrc, Buffer.from(pngBase64, 'base64'));

    const traversalAsset = runImportDryRun(
      { asset: pngSrc, target: 'assets/%2e%2e/escape.png', write: true },
      { rootDir: cleanRepo.rootDir }
    );
    assert.ok(traversalAsset.errors.some((e) => e.includes('Invalid or unsafe target asset path')));

    const backslashAsset = runImportDryRun(
      { asset: pngSrc, target: 'assets\\escape.png', write: true },
      { rootDir: cleanRepo.rootDir }
    );
    assert.ok(backslashAsset.errors.some((e) => e.includes('Invalid or unsafe target asset path')));

    const goodAsset = runImportDryRun(
      { asset: pngSrc, target: 'assets/notes/plate.png', write: true },
      { rootDir: cleanRepo.rootDir }
    );
    assert.deepEqual(goodAsset.errors, []);
    assert.deepEqual(goodAsset.detectedDimensions, { width: 2, height: 2 });
    assert.equal(fs.existsSync(path.join(cleanRepo.publicDir, 'assets', 'notes', 'plate.png')), true);
  });

  it('A3: URL validators reject backslashes, encoded traversal, origin confusion, and ambiguous relative paths', () => {
    // Valid routes, assets, http(s), and contact hrefs
    assert.equal(isSafeInternalRoute('/notes/'), true);
    assert.equal(isSafeInternalRoute('/test/typeofpsnlty/'), true);
    assert.equal(isSafePublicAssetPath('/assets/notes/diagram.webp', ['.webp', '.png', '.pdf']), true);
    assert.equal(isSafeHttpUrl('https://ent.kingvamp.asia/'), true);
    assert.equal(isSafeContactHref('mailto:public@kingvamp.asia'), true);

    // Backslashes & backslash origin confusion
    assert.equal(isSafeUrl('/\\evil.example'), false);
    assert.equal(isSafeUrl('/notes\\secret'), false);
    assert.equal(isSafeUrl('https:\\\\evil.example'), false);
    assert.equal(isSafePublicAssetPath('/assets\\notes\\a.png', ['.png']), false);

    // Encoded traversal & multi-pass encoding
    assert.equal(isSafeInternalRoute('/notes/%2e%2e/secret'), false);
    assert.equal(isSafeInternalRoute('/notes/%252e%252e/secret'), false);
    assert.equal(isSafePublicAssetPath('/assets/%2e%2e/secret.pdf', ['.pdf']), false);
    assert.equal(isSafePublicAssetPath('/assets/notes/a%2fb.png', ['.png']), false);
    assert.equal(isSafePublicAssetPath('/assets/notes/a.png?v=1', ['.png']), false);

    // Origin confusion & userinfo spoofing
    assert.equal(isSafeUrl('//evil.example/payload'), false);
    assert.equal(isSafeHttpUrl('http:example.com'), false);
    assert.equal(isSafeHttpUrl('http:/example.com'), false);
    assert.equal(isSafeHttpUrl('https://kingvamp.asia@evil.example/'), false);
    assert.equal(isSafeHttpUrl('https://user:pass@example.com/'), false);
    assert.equal(isSafeUrl('javascript:alert(1)'), false);
    assert.equal(isSafeUrl('data:text/html,<script>1</script>'), false);

    // Ambiguous relative paths (no leading /)
    assert.equal(isSafeUrl('notes/sample'), false);
    assert.equal(isSafeUrl('./cover.webp'), false);
    assert.equal(isSafeUrl('../secret.md'), false);
    assert.equal(isSafeUrl('about/'), false);

    // Contact href header/query injection
    assert.equal(isSafeContactHref('mailto:a@example.com?subject=evil'), false);
    assert.equal(isSafeContactHref('mailto:invalid-address'), false);
  });
});
