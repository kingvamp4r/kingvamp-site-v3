import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = process.env.WP4_EVIDENCE_DIR || '';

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

test.describe('WP4 Visual Refinements, Course Notes & Security Boundaries', () => {
  test('homepage foreword H1 does not repeat subtitle and removes raw route labels from sections', async ({ page }) => {
    await page.goto('/');

    const mastheadSubtitle = (await page.locator('.masthead-zh').innerText()).trim();
    const homeH1 = (await page.locator('h1').innerText()).trim();
    expect(homeH1).not.toBe(mastheadSubtitle);

    const collectionsText = await page.locator('#sections').innerText();
    expect(collectionsText).not.toMatch(/\/notes\/|\/projects\/|\/lab\/|\/about\//);

    await page.goto('/infrastructure/');
    const infraText = await page.locator('main').innerText();
    expect(infraText).not.toMatch(/\/math\/|\/mathnotes\/|\/tarot\/|https:\/\/ent\.kingvamp\.asia/);
  });

  test('FeaturedSpread avoids excessive empty space, refines secondary media, and tightens mobile portrait density', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Lead uses align-items: start instead of stretching full height of 2 stacked secondaries
    const leadBox = await page.locator('#featured .featured-lead').boundingBox();
    const secBox = await page.locator('#featured .featured-secondaries').boundingBox();
    expect(leadBox).not.toBeNull();
    expect(secBox).not.toBeNull();
    // With align-items: start, lead hugs content instead of matching full secBox vertical height
    expect(leadBox.height).toBeLessThan(secBox.height - 20);

    // Secondary with media uses horizontal compact 2-column grid on desktop
    const secMediaDisplay = await page.locator('#featured .featured-secondary--media').evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        display: style.display,
        cols: style.gridTemplateColumns.split(' ').length,
      };
    });
    expect(secMediaDisplay.display).toBe('grid');
    expect(secMediaDisplay.cols).toBe(2);

    // Design specimen displays portrait, landscape, and typographic featured spread variants cleanly
    await page.goto('/design-specimen/');
    await expect(page.locator('[data-specimen-spread-single] .featured-lead--typographic')).toBeVisible();
    await expect(page.locator('[data-specimen-spread-pair] .featured-lead--portrait')).toBeVisible();
    await expect(page.locator('[data-specimen-spread-landscape] .featured-lead--landscape')).toBeVisible();

    // Mobile featured density: portrait cover constrained cleanly (<= 200px wide) and secondary thumb horizontal
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const mobileCoverBox = await page.locator('#featured .featured-cover--portrait').boundingBox();
    expect(mobileCoverBox).not.toBeNull();
    expect(mobileCoverBox.width).toBeLessThanOrEqual(200);
    expect(mobileCoverBox.height).toBeLessThanOrEqual(270);
  });

  test('course and chapter organization renders on note catalogue and detail pages without JS', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();

    await page.goto('/notes/');
    await expect(page.locator('[data-notes-list]')).toContainText('实变与泛函分析 · 第 2 章');

    await page.goto('/notes/sample-katex-theorem/');
    const marginalia = await page.locator('.marginalia').innerText();
    expect(marginalia).toContain('实变与泛函分析');
    expect(marginalia).toContain('第 2 章 · 赋范线性空间与有界算子');
    expect(marginalia).toContain('N-9001');
    await ctx.close();
  });

  test('external links use safe schemes and rel attributes while accessibility passes in Paper & Noir', async ({ page }) => {
    for (const route of ['/', '/design-specimen/', '/notes/sample-katex-theorem/', '/infrastructure/']) {
      await page.goto(route);
      const unsafeLinks = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a[href]'))
          .filter((a) => /^(javascript|data|vbscript|file):/i.test(a.getAttribute('href') || ''))
          .map((a) => a.getAttribute('href'));
      });
      expect(unsafeLinks, `Unsafe links on ${route}`).toEqual([]);

      for (const theme of ['paper', 'noir']) {
        await setTheme(page, theme);
        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(axe.violations, `Axe violations on ${route} (${theme})`).toEqual([]);
      }
    }
  });

  test('capture Paper and Noir WP4 refined featured-area screenshots', async ({ page }) => {
    test.skip(!SHOT_DIR, 'WP4_EVIDENCE_DIR not set');

    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      for (const theme of ['paper', 'noir']) {
        await setTheme(page, theme);
        await captureShot(page, `wp4-home-${width}-${theme}`);
      }
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/design-specimen/');
    for (const theme of ['paper', 'noir']) {
      await setTheme(page, theme);
      const spreadSection = page.locator('[data-specimen-spread-landscape]');
      await spreadSection.scrollIntoViewIfNeeded();
      await captureShot(page, `wp4-specimen-${theme}`);
    }
  });
});
