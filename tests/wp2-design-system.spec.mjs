import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = process.env.WP2_EVIDENCE_DIR || '';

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

test.describe('WP2 Editorial Archive Design System Verification', () => {
  test('WCAG 2.2 AA automated axe scan passes on core pages and specimen in Paper and Noir', async ({ page }) => {
    test.setTimeout(90_000);
    const targets = [
      '/',
      '/notes/',
      '/notes/sample-katex-theorem/',
      '/lab/',
      '/about/',
      '/design-specimen/',
      '/404.html',
    ];

    for (const route of targets) {
      await page.goto(route);
      for (const theme of ['paper', 'noir']) {
        await setTheme(page, theme);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          results.violations,
          `Axe WCAG violations on ${route} (${theme}): ${JSON.stringify(results.violations, null, 2)}`
        ).toEqual([]);
      }
    }
  });

  test('keyboard navigation works for skip link, theme switcher, filters, and mobile menu', async ({ page, browserName }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/notes/');

    // Skip link receives focus on first Tab (macOS WebKit uses Option+Tab for links by default)
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    await expect(page.locator('.skip-link')).toBeFocused();

    // Theme switcher operable via keyboard
    const noirBtn = page.locator('[data-theme-option="noir"]');
    await noirBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir');

    // Filter button operable via keyboard
    const mathFilter = page.locator('[data-notes-filter] [data-filter="mathematics"]');
    await mathFilter.focus();
    await page.keyboard.press('Space');
    await expect(mathFilter).toHaveAttribute('aria-pressed', 'true');

    // Mobile <details> nav operable via keyboard at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const summary = page.locator('.mobile-nav-summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.mobile-nav-details')).toHaveAttribute('open', '');
    await expect(page.locator('.mobile-nav-details a[href="/notes/"]')).toBeVisible();
  });

  test('200% root-font scaling, 200% zoom equivalent, and 320..1920px viewports reflow without overflow or wordmark clipping', async ({ page, browserName }) => {
    const widths = [320, 390, 640, 768, 1024, 1440, 1920];
    const routes = ['/', '/notes/', '/notes/sample-katex-theorem/', '/design-specimen/'];

    for (const route of routes) {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(route);

        const metrics = await page.evaluate(() => {
          const wordmark = document.querySelector('.brand-wordmark');
          const style = wordmark ? getComputedStyle(wordmark) : null;
          const rect = wordmark ? wordmark.getBoundingClientRect() : null;
          const rectCount = wordmark ? wordmark.getClientRects().length : 0;
          const fontSize = style ? parseFloat(style.fontSize) : 0;
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            wordmarkRects: rectCount,
            wordmarkLeft: rect ? rect.left : -1,
            wordmarkRight: rect ? rect.right : Infinity,
            wordmarkHeight: rect ? rect.height : Infinity,
            wordmarkScrollWidth: wordmark ? wordmark.scrollWidth : Infinity,
            wordmarkClientWidth: wordmark ? wordmark.clientWidth : 0,
            wordmarkWhiteSpace: style ? style.whiteSpace : '',
            fontSize,
          };
        });

        expect(metrics.scrollWidth, `${route} at ${width}px overflowed`).toBeLessThanOrEqual(metrics.innerWidth);
        expect(metrics.wordmarkRects, `wordmark wrapped on ${route} at ${width}px`).toBe(1);
        expect(metrics.wordmarkWhiteSpace).toBe('nowrap');
        expect(metrics.wordmarkLeft, `wordmark clipped left on ${route} at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(metrics.wordmarkRight, `wordmark clipped right on ${route} at ${width}px`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.wordmarkScrollWidth, `wordmark internal overflow on ${route} at ${width}px`).toBeLessThanOrEqual(metrics.wordmarkClientWidth + 1);
        expect(metrics.wordmarkHeight, `wordmark multi-line height on ${route} at ${width}px`).toBeLessThanOrEqual(metrics.fontSize * 1.4);
      }
    }

    // 200% root-font scaling test (distinct from OS/browser full-page zoom)
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/notes/sample-katex-theorem/');
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      const zoomOverflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        zoomOverflow.scrollWidth,
        `200% root-font scaling overflow at ${width}px`
      ).toBeLessThanOrEqual(zoomOverflow.innerWidth);
    }

    // CSS zoom: 2 check on Chromium (approximates 200% browser page zoom at 1280px -> 640px CSS px)
    if (browserName === 'chromium') {
      await page.setViewportSize({ width: 1280, height: 844 });
      await page.goto('/notes/sample-katex-theorem/');
      await page.evaluate(() => {
        document.documentElement.style.zoom = '2';
      });
      const cssZoom = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(cssZoom.scrollWidth).toBeLessThanOrEqual(cssZoom.innerWidth);
    }
  });

  test('design specimen and core pages remain legible with JS disabled', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();

    for (const route of ['/', '/notes/', '/notes/sample-katex-theorem/', '/design-specimen/']) {
      const resp = await page.goto(route);
      expect(resp?.status()).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
    }

    expect(await page.locator('.theorem-block').count()).toBe(3);
    expect(await page.locator('.figure-plate').count()).toBe(1);
    expect(await page.locator('.katex').count()).toBeGreaterThan(0);
    await ctx.close();
  });

  test('capture Paper and Noir screenshots across mobile, tablet, and desktop viewports', async ({ page }) => {
    test.skip(!SHOT_DIR, 'WP2_EVIDENCE_DIR not set');

    const matrix = [
      { route: '/', name: 'home', widths: [390, 768, 1440] },
      { route: '/notes/sample-katex-theorem/', name: 'note-math', widths: [390, 1440] },
      { route: '/notes/', name: 'catalogue-notes', widths: [390, 1440] },
      { route: '/design-specimen/', name: 'specimen', widths: [390, 768, 1440] },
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
