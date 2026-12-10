import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = process.env.CAPTURE_EVIDENCE_DIR || '';

async function maybeShot(page, name) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false });
}

test.describe('WP1 Architecture Foundation Smoke Tests', () => {
  test('core routes return 200 with unique H1, canonical, and zero console errors', async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const routes = [
      { path: '/', h1: '一座持续生长的个人档案馆。' },
      { path: '/notes/', h1: '手稿' },
      { path: '/notes/sample-katex-theorem/', h1: '示例手稿：可分扩张与算子范数基础笔记（Dev Fixture）' },
      { path: '/projects/', h1: '作品' },
      { path: '/projects/sample-archive-foundation/', h1: '示例作品：数字档案馆静态基线与竖版封面测试（Dev Fixture）' },
      { path: '/lab/', h1: '实验室' },
      { path: '/lab/resume-builder/', h1: '本地简历生成器' },
      { path: '/about/', h1: '关于 Kingvamp.asia' },
      { path: '/infrastructure/', h1: '基础设施与公开服务' },
      { path: '/changelog/', h1: '更新日志' },
    ];

    for (const r of routes) {
      const resp = await page.goto(r.path);
      expect(resp?.status(), `status for ${r.path}`).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toContainText(r.h1);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toBe(`https://kingvamp.asia${r.path}`);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('unknown route and draft fixture return real HTTP 404', async ({ page }) => {
    const missing = await page.goto('/does-not-exist/');
    expect(missing?.status()).toBe(404);
    await expect(page.locator('h1')).toContainText('未找到该档案页面');

    const draftResp = await page.goto('/notes/draft-internal-only/');
    expect(draftResp?.status()).toBe(404);
  });

  test('KaTeX math renders statically and note works with JS disabled', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();

    const home = await page.goto('/');
    expect(home?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('一座持续生长的个人档案馆。');

    const note = await page.goto('/notes/sample-katex-theorem/');
    expect(note?.status()).toBe(200);
    expect(await page.locator('.katex').count()).toBeGreaterThan(0);
    expect(await page.locator('.katex-display').count()).toBeGreaterThan(0);
    await ctx.close();
  });

  test('legacy hash compatibility maps known routes and preserves ordinary anchors', async ({ page }) => {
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

    await page.goto('/#/notes/N-01');
    await page.waitForURL('**/notes/sample-katex-theorem/');
    await expect(page.locator('h1')).toContainText('示例手稿');

    // Retired PR #1 placeholders remain 404 even in fixture mode
    await page.goto('/about/');
    const retiredPromise = page.waitForResponse((res) => res.url().endsWith('/archive-not-found/'));
    await page.goto('/#/notes/note-01');
    const retiredRes = await retiredPromise;
    await page.waitForURL('**/archive-not-found/');
    expect(retiredRes.status()).toBe(404);

    // Ordinary anchor stays on /
    await page.goto('/#recent');
    await expect(page).toHaveURL('http://127.0.0.1:4399/#recent');
    await expect(page.locator('h1')).toContainText('一座持续生长的个人档案馆。');

    // Unknown legacy hash routes cleanly to 404 without loop
    const notFoundRespPromise = page.waitForResponse((res) => res.url().endsWith('/archive-not-found/'));
    await page.goto('/#/notes/unknown-legacy-slug');
    const notFoundResp = await notFoundRespPromise;
    await page.waitForURL('**/archive-not-found/');
    expect(notFoundResp.status()).toBe(404);
    await expect(page.locator('h1')).toContainText('未找到该档案页面');
  });

  test('theme switcher persists across reload and browser history', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-theme-option="noir"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');

    await page.locator('nav[aria-label="主导航"] a[href="/notes/"]').first().click();
    await page.waitForURL('**/notes/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');

    await page.goBack();
    await page.waitForURL('http://127.0.0.1:4399/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');

    await page.locator('[data-theme-option="paper"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  });

  test('responsive viewports (320..1920) have zero horizontal page overflow', async ({ page }) => {
    const widths = [320, 390, 768, 1024, 1440, 1920];
    const targetPages = [
      { route: '/', tag: 'home' },
      { route: '/notes/sample-katex-theorem/', tag: 'note-katex' },
    ];

    for (const target of targetPages) {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(target.route);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `${target.route} at ${width}px: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        ).toBeLessThanOrEqual(overflow.innerWidth);

        if ((width === 320 || width === 1440) && target.tag === 'home') {
          await maybeShot(page, `${target.tag}-${width}-paper`);
        }
        if (width === 1440 && target.tag === 'note-katex') {
          await page.locator('[data-theme-option="noir"]').click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');
          await page.waitForTimeout(300);
          await maybeShot(page, `${target.tag}-${width}-noir`);
          await page.locator('[data-theme-option="paper"]').click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
        }
      }
    }
  });
});
