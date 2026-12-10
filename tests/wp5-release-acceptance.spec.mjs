import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startIsolatedPreviewServer } from './wp5-preview-server.mjs';

let preview;

test.beforeAll(async () => {
  preview = await startIsolatedPreviewServer({ port: 0 });
});

test.afterAll(async () => {
  if (preview?.server) {
    await new Promise((resolve) => preview.server.close(resolve));
  }
});

test.describe('WP5 Gate C Isolated Release Acceptance (Clean Prod + Mocked Legacy Precedence)', () => {
  test('verifies native routes, recent-accessions link accuracy, real 404s, and zero SPA catch-all rewrite', async ({ page }) => {
    const nativeRoutes = [
      '/',
      '/notes/',
      '/projects/',
      '/projects/kingvamp-site-v3/',
      '/lab/',
      '/about/',
      '/infrastructure/',
      '/changelog/',
    ];

    for (const r of nativeRoutes) {
      const resp = await page.goto(`${preview.baseUrl}${r}`);
      expect(resp?.status(), `status on ${r}`).toBe(200);
      expect(resp?.headers()['x-handler']).toBe('astro-clean-dist');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://kingvamp.asia${r}`);
    }

    // Recent accessions header link must NOT mislead visitors to /notes/ when only P-0001 (project) is shown
    await page.goto(`${preview.baseUrl}/`);
    const recentLink = page.locator('#recent .section-head__link');
    await expect(recentLink).toHaveAttribute('href', '/projects/');
    await expect(recentLink).toHaveText('浏览全部作品 →');

    // ER-001 & P-0001 integrity without fixtures/private leaks
    const homeText = await page.locator('main').innerText();
    expect(homeText).toContain('一座持续生长的个人档案馆。');
    expect(homeText).toContain('P-0001');
    expect(homeText).not.toMatch(/Dev Fixture|N-9001|P-9001|wyse3040|liu_liyuan|nwpu/i);

    // Real HTTP 404 on unknown routes, deferred routes, design-specimen, and unpublished L-0007 lab slug
    for (const missing of ['/unknown-path/', '/gallery/', '/museum/', '/design-specimen/', '/lab/typeofpsnlty/']) {
      const resp = await page.goto(`${preview.baseUrl}${missing}`);
      expect(resp?.status(), `404 on ${missing}`).toBe(404);
      expect(resp?.headers()['x-handler']).toBe('astro-404');
      await expect(page.locator('h1')).toContainText('未找到该档案页面');
    }
  });

  test('verifies route precedence for preserved legacy apps, APIs, content, and 401 auth boundaries', async ({ request }) => {
    for (const appPath of ['/math/', '/mathnotes/', '/tarot/', '/test/typeofpsnlty/']) {
      const res = await request.get(`${preview.baseUrl}${appPath}`);
      expect(res.status(), `status on ${appPath}`).toBe(200);
      expect(res.headers()['x-legacy-handler']).toContain('mock-preserved:');
    }

    const apiRes = await request.get(`${preview.baseUrl}/api/health`);
    expect(apiRes.status()).toBe(200);
    expect(apiRes.headers()['x-legacy-handler']).toBe('mock-legacy-api');

    const contentRes = await request.get(`${preview.baseUrl}/content/sample.json`);
    expect(contentRes.status()).toBe(200);
    expect(contentRes.headers()['x-legacy-handler']).toBe('mock-legacy-content');

    for (const protectedPath of ['/ics_admin/', '/mailtrack/', '/monitor/']) {
      const authRes = await request.get(`${preview.baseUrl}${protectedPath}`);
      expect(authRes.status(), `auth boundary on ${protectedPath}`).toBe(401);
      expect(authRes.headers()['x-legacy-handler']).toBe('mock-auth-boundary');
    }
  });

  test('verifies legacy hash compat, keyboard nav, zoom reflow, reduced motion, and a11y on clean prod', async ({ browser, page }) => {
    test.setTimeout(60_000);

    // Legacy hash compat against isolated preview
    await page.goto(`${preview.baseUrl}/#/tools`);
    await page.waitForURL('**/lab/');
    await expect(page.locator('h1')).toContainText('实验室');

    await page.goto(`${preview.baseUrl}/#/notes/note-01`);
    await page.waitForURL('**/archive-not-found/');
    await expect(page.locator('h1')).toContainText('未找到该档案页面');

    // Reduced-motion context + 200% zoom equivalent + keyboard focus
    const rmCtx = await browser.newContext({ reducedMotion: 'reduce' });
    const rmPage = await rmCtx.newPage();
    await rmPage.setViewportSize({ width: 640, height: 844 });
    await rmPage.goto(`${preview.baseUrl}/`);
    const overflow = await rmPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    await rmPage.keyboard.press('Tab');
    await expect(rmPage.locator('.skip-link')).toBeFocused();
    await rmCtx.close();

    // Axe WCAG 2.2 AA scan in Paper and Noir on homepage & P-0001 detail
    for (const route of ['/', '/projects/kingvamp-site-v3/']) {
      await page.goto(`${preview.baseUrl}${route}`);
      for (const theme of ['paper', 'noir']) {
        await page.locator(`[data-theme-option="${theme}"]`).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.waitForTimeout(240);
        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(axe.violations, `Axe violations on ${route} (${theme})`).toEqual([]);
      }
    }
  });
});
