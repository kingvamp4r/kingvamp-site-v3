import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { validateArchiveEntries } from '../src/lib/archive-contracts.mjs';

const fixtureArchive = validateArchiveEntries({
  rootDir: process.cwd(),
  notesDir: path.join(process.cwd(), 'src', 'content', 'notes'),
  projectsDir: path.join(process.cwd(), 'src', 'content', 'projects'),
  publicDir: path.join(process.cwd(), 'public'),
});
const publicFixtureAndProdProjectsCount = fixtureArchive.entries.filter(
  (e) => e.collectionName === 'projects' && e.data.visibility === 'public'
).length;

const SHOT_DIR = process.env.WP3_EVIDENCE_DIR || '';

async function captureShot(page, name) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: true });
}

async function setTheme(page, mode) {
  await page.locator(`[data-theme-option="${mode}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
  await page.waitForTimeout(280);
}

test.describe('WP3 Homepage & Core Catalogue Verification', () => {
  test('seven-zone homepage preserves independent featured ordering and bounds recent list to 6', async ({ page }) => {
    await page.goto('/');

    // 7 zones present
    await expect(page.locator('header .masthead-full')).toBeVisible();
    await expect(page.locator('nav[aria-label="主导航"]')).toBeVisible();
    await expect(page.locator('#foreword')).toBeVisible();
    await expect(page.locator('#featured .featured-spread')).toBeVisible();
    await expect(page.locator('#recent .recent-ledger')).toBeVisible();
    await expect(page.locator('#sections .collection-grid')).toBeVisible();
    await expect(page.locator('footer.colophon')).toBeVisible();

    // Recent accessions strictly bounded to 6 newest entries
    const recentRows = page.locator('#recent .recent-row');
    await expect(recentRows).toHaveCount(6);
    const recentText = await page.locator('#recent').innerText();
    expect(recentText).not.toContain('2026-12-01');
    expect(recentText).not.toContain('2026-12-03');

    // Featured entries (including older P-9001 and N-9003) remain selected independently in explicit order
    const leadTitle = await page.locator('#featured .featured-lead__title').innerText();
    expect(leadTitle).toContain('数字档案馆静态基线');
    await expect(page.locator('#featured .featured-cover--portrait')).toBeVisible();

    const secondaryTitles = await page.locator('#featured .featured-secondary__title').allInnerTexts();
    expect(secondaryTitles).toHaveLength(2);
    expect(secondaryTitles[0]).toContain('可分扩张与算子范数基础笔记');
    expect(secondaryTitles[1]).toContain('Topological Dualities');

    // N-9003 has no cover and uses typographic presentation cleanly
    const secondItemThumbCount = await page.locator('#featured .featured-secondary').nth(1).locator('.featured-thumb').count();
    expect(secondItemThumbCount).toBe(0);
  });

  test('FeaturedSpread 1-entry and 2-entry variants render cleanly in design specimen', async ({ page }) => {
    await page.goto('/design-specimen/');
    await expect(page.locator('[data-specimen-spread-single] .featured-spread--single')).toBeVisible();
    await expect(page.locator('[data-specimen-spread-single] .featured-secondary')).toHaveCount(0);
    await expect(page.locator('[data-specimen-spread-pair] .featured-spread--pair')).toBeVisible();
    await expect(page.locator('[data-specimen-spread-pair] .featured-secondary')).toHaveCount(1);
  });

  test('catalogue pages use distinct layouts, preserve L-0007/L-0008 identities, and provide filter reset', async ({ page }) => {
    // Notes catalogue with filter + clear button
    await page.goto('/notes/');
    await expect(page.locator('[data-notes-list] .ledger-entry')).toHaveCount(6);
    await page.locator('[data-notes-filter] [data-filter="mathematics"]').click();
    await expect(page.locator('[data-notes-list] .ledger-entry:visible')).toHaveCount(2);
    await expect(page.locator('[data-filter-reset]')).toBeVisible();
    await page.locator('[data-filter-reset]').click();
    await expect(page.locator('[data-notes-list] .ledger-entry:visible')).toHaveCount(6);

    // Projects distinct grid catalogue + detail
    await page.goto('/projects/');
    await expect(page.locator('.project-grid .project-card')).toHaveCount(publicFixtureAndProdProjectsCount);
    await page.locator('.project-card').first().click();
    await page.waitForURL('**/projects/**');
    await expect(page.locator('.meta-box')).toBeVisible();

    // Lab registry: L-0007 typeofpsnlty is NOT exposed; L-0008 kingvamp-site-mcp is present; L-0005 links verified repo
    await page.goto('/lab/');
    const labText = await page.locator('[data-lab-list]').innerText();
    expect(labText).toContain('L-0008');
    expect(labText).not.toContain('L-0007');
    expect(labText).not.toContain('typeofpsnlty');

    await page.goto('/lab/cumcm-workflow/');
    await expect(page.locator('a[href="https://github.com/kingvamp4r/cumcm-workflow-skill"]')).toBeVisible();
  });

  test('WCAG 2.2 AA automated axe scan passes across all WP3 routes in Paper and Noir', async ({ page }) => {
    test.setTimeout(90_000);
    const routes = [
      '/',
      '/notes/',
      '/projects/',
      '/projects/sample-archive-foundation/',
      '/lab/',
      '/lab/cumcm-workflow/',
      '/about/',
      '/infrastructure/',
      '/changelog/',
    ];

    for (const route of routes) {
      await page.goto(route);
      for (const theme of ['paper', 'noir']) {
        await setTheme(page, theme);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(results.violations, `Axe violations on ${route} (${theme})`).toEqual([]);
      }
    }
  });

  test('all WP3 routes work with JS disabled and have zero horizontal overflow across 320..1920px', async ({ browser, page }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const noJsPage = await ctx.newPage();
    for (const route of ['/', '/notes/', '/projects/', '/projects/sample-archive-foundation/', '/lab/', '/about/']) {
      const resp = await noJsPage.goto(route);
      expect(resp?.status()).toBe(200);
      await expect(noJsPage.locator('h1')).toBeVisible();
    }
    await ctx.close();

    for (const route of ['/', '/projects/', '/lab/', '/about/']) {
      for (const width of [320, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(route);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(overflow.scrollWidth, `${route} at ${width}px overflowed`).toBeLessThanOrEqual(overflow.innerWidth);
      }
    }
  });

  test('capture Paper and Noir WP3 screenshots across mobile, tablet, and desktop widths', async ({ page }) => {
    test.skip(!SHOT_DIR, 'WP3_EVIDENCE_DIR not set');

    const matrix = [
      { route: '/', name: 'home', widths: [390, 768, 1440] },
      { route: '/notes/', name: 'notes-catalogue', widths: [390, 1440] },
      { route: '/projects/', name: 'projects-catalogue', widths: [390, 1440] },
      { route: '/projects/sample-archive-foundation/', name: 'project-detail', widths: [390, 1440] },
      { route: '/lab/', name: 'lab-catalogue', widths: [390, 1440] },
      { route: '/about/', name: 'about', widths: [390, 1440] },
    ];

    for (const item of matrix) {
      for (const width of item.widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(item.route);
        for (const theme of ['paper', 'noir']) {
          await setTheme(page, theme);
          await captureShot(page, `${item.name}-${width}-${theme}`);
        }
      }
    }
  });
});
