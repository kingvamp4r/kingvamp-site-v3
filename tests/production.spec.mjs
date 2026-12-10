import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { APPROVED_ARCHIVE_CONFIG } from '../src/data/editorial-config';
import { validateArchiveEntries } from '../src/lib/archive-contracts.mjs';
import { computeExpectedFeaturedIds } from '../src/lib/dist-verifier.mjs';

const PROD_SHOT_DIR = process.env.WP4_PROD_EVIDENCE_DIR || '';

const ROOT = process.cwd();
const archive = validateArchiveEntries({
  rootDir: ROOT,
  notesDir: path.join(ROOT, 'src', 'content', 'notes'),
  projectsDir: path.join(ROOT, 'src', 'content', 'projects'),
  publicDir: path.join(ROOT, 'public'),
});

const publicProductionEntries = archive.entries.filter(
  (e) => e.data.visibility === 'public' && !e.data.fixture
);
const publicNotes = publicProductionEntries.filter((e) => e.collectionName === 'notes');
const publicProjects = publicProductionEntries.filter((e) => e.collectionName === 'projects');
const expectedFeaturedIds = computeExpectedFeaturedIds(
  publicProductionEntries,
  APPROVED_ARCHIVE_CONFIG.featuredIds
);

test.describe('WP4 Clean Production Smoke Tests (Dynamic Empty/Populated Expectations)', () => {
  test('core production routes match approved editorial configuration and actual public entries', async ({ page }) => {
    const core = [
      { path: '/', h1: APPROVED_ARCHIVE_CONFIG.foreword.heading },
      { path: '/notes/', h1: '手稿' },
      { path: '/projects/', h1: '作品' },
      { path: '/lab/', h1: '实验室' },
      { path: '/about/', h1: '关于 Kingvamp.asia' },
      { path: '/infrastructure/', h1: '基础设施与公开服务' },
      { path: '/changelog/', h1: '更新日志' },
    ];

    for (const r of core) {
      const resp = await page.goto(r.path);
      expect(resp?.status(), `status for ${r.path}`).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toContainText(r.h1);
    }

    await page.goto('/');
    await expect(page.locator('meta[name="author"]')).toHaveAttribute('content', 'Lucian Liu');
    await expect(page.locator('#foreword')).not.toContainText('Dev Fixture');
    await expect(page.locator('#foreword')).toContainText('这里收录我的数学手稿、技术实践、个人作品，以及生活中值得保存的事物。');
    await expect(page.locator('#foreword')).toContainText('这座档案馆没有预设的终点。');
    await expect(page.locator('#foreword')).toContainText('— Lucian Liu');
    await expect(page.locator('#foreword')).toContainText('更新于 2026-12-10');
    await expect(page.locator('#foreword')).toContainText('推进数学分析、抽象代数与常微分方程的学习及知识整理。');
    await expect(page.locator('#sections')).toContainText('数学、计算机与个人思考的文字记录。');
    await expect(page.locator('#sections')).toContainText('从想法到实现，记录项目的构思、过程与成果。');
    await expect(page.locator('#sections')).toContainText('网页工具、交互应用与尚在探索中的实验。');
    await expect(page.locator('#sections')).toContainText('关于作者、档案馆及其记录原则。');
    await expect(page.locator('footer.colophon')).toContainText('记录知识、创造与经历。');
    await expect(page.locator('footer.colophon')).toContainText('© 2026 Lucian Liu');
    await expect(page.locator('.colophon__contacts')).toHaveCount(0);

    if (expectedFeaturedIds.length === 0) {
      await expect(page.locator('#featured')).toHaveCount(0);
    } else {
      await expect(page.locator('#featured .featured-spread')).toBeVisible();
      const featuredText = await page.locator('#featured').innerText();
      for (const id of expectedFeaturedIds) {
        expect(featuredText).toContain(id);
      }
    }

    if (publicProductionEntries.length === 0) {
      await expect(page.locator('#recent .empty-state')).toBeVisible();
    } else {
      await expect(page.locator('#recent .recent-row')).toHaveCount(
        Math.min(6, publicProductionEntries.length)
      );
    }

    await page.goto('/notes/');
    if (publicNotes.length === 0) {
      await expect(page.locator('.empty-state')).toBeVisible();
    } else {
      await expect(page.locator('[data-notes-list] .ledger-entry')).toHaveCount(publicNotes.length);
    }

    await page.goto('/projects/');
    if (publicProjects.length === 0) {
      await expect(page.locator('.empty-state')).toBeVisible();
    } else {
      await expect(page.locator('.project-grid .project-card')).toHaveCount(publicProjects.length);
    }

    await page.goto('/about/');
    if (APPROVED_ARCHIVE_CONFIG.personalIntro === null) {
      await expect(page.locator('.empty-state')).toBeVisible();
    } else {
      await expect(page.locator('main')).toContainText('我是 Lucian Liu，一名信息与计算科学专业的本科生。');
      await expect(page.locator('main')).toContainText('关于这座档案馆');
      await expect(page.locator('main')).toContainText('关于记录');
      await expect(page.locator('main')).toContainText('（筹备中）');
      await expect(page.locator('main')).not.toContainText('待 Owner 审定补充');
    }

    expect((await page.goto('/design-specimen/'))?.status()).toBe(404);
    expect((await page.goto('/gallery/'))?.status()).toBe(404);
    expect((await page.goto('/museum/'))?.status()).toBe(404);
  });

  test('production-mode legacy hash compatibility maps core routes and rejects retired/fixture notes as 404', async ({ page }) => {
    await page.goto('/#/notes');
    await page.waitForURL('**/notes/');
    await expect(page.locator('h1')).toContainText('手稿');

    await page.goto('/#/tools');
    await page.waitForURL('**/lab/');
    await expect(page.locator('h1')).toContainText('实验室');

    await page.goto('/#/services');
    await page.waitForURL('**/infrastructure/');
    await expect(page.locator('h1')).toContainText('基础设施与公开服务');

    await page.goto('/#/about');
    await page.waitForURL('**/about/');
    await expect(page.locator('h1')).toContainText('关于 Kingvamp.asia');

    await page.goto('/#foreword');
    await expect(page).toHaveURL('http://127.0.0.1:4399/#foreword');

    // Retired PR #1 placeholders and unpublished dev fixtures must always resolve to HTTP 404 in production mode
    for (const retiredHash of ['/#/notes/note-01', '/#/notes/N-01', '/#/notes/N-9001', '/#/notes/sample-katex-theorem']) {
      await page.goto('/about/');
      const notFoundPromise = page.waitForResponse((res) => res.url().endsWith('/archive-not-found/'));
      await page.goto(retiredHash);
      const res = await notFoundPromise;
      await page.waitForURL('**/archive-not-found/');
      expect(res.status(), `expected HTTP 404 for ${retiredHash}`).toBe(404);
      await expect(page.locator('h1')).toContainText('未找到该档案页面');
    }
  });

  test('capture clean production homepage and about screenshots across Paper and Noir', async ({ page }) => {
    test.skip(!PROD_SHOT_DIR, 'WP4_PROD_EVIDENCE_DIR not set');
    fs.mkdirSync(PROD_SHOT_DIR, { recursive: true });

    for (const target of [
      { route: '/', name: 'prod-home' },
      { route: '/about/', name: 'prod-about' },
    ]) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(target.route);
        for (const theme of ['paper', 'noir']) {
          await page.locator(`[data-theme-option="${theme}"]`).click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await page.waitForTimeout(280);
          await page.screenshot({
            path: path.join(PROD_SHOT_DIR, `${target.name}-${width}-${theme}.png`),
            fullPage: true,
          });
        }
      }
    }
  });
});
