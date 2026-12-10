import { expect, test } from '@playwright/test';

test.describe('WP3 Clean Production Mode Smoke Tests', () => {
  test('core production routes render cleanly without unapproved sample content', async ({ page }) => {
    const core = [
      { path: '/', h1: '手稿、作品与实验归档' },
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
    await expect(page.locator('#featured')).toHaveCount(0);
    await expect(page.locator('#recent .empty-state')).toContainText('暂无已公开发布的档案条目');
    await expect(page.locator('#foreword')).not.toContainText('Dev Fixture');

    await page.goto('/notes/');
    await expect(page.locator('.empty-state')).toContainText('暂无已公开发布的手稿条目');

    await page.goto('/projects/');
    await expect(page.locator('.empty-state')).toContainText('暂无已公开发布的作品档案');

    await page.goto('/about/');
    await expect(page.locator('.empty-state')).toContainText('个人简介与公开联系方式待 Owner 审定补充');

    const specimenResp = await page.goto('/design-specimen/');
    expect(specimenResp?.status()).toBe(404);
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

    // Retired PR #1 placeholders and unpublished dev fixtures must resolve to HTTP 404 in production mode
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
});
