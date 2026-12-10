import { chromium } from '@playwright/test';
import { startIsolatedPreviewServer } from '../tests/wp5-preview-server.mjs';

function parseArgs(argv) {
  const args = { routes: ['/', '/projects/kingvamp-site-v3/'], runs: 5, label: 'clean-production' };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--routes' && argv[i + 1]) {
      args.routes = argv[i + 1].split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (tok === '--runs' && argv[i + 1]) {
      args.runs = Math.max(5, Number(argv[i + 1]) || 5);
      i += 1;
    } else if (tok === '--label' && argv[i + 1]) {
      args.label = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function summarize(values) {
  const valid = values.filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  if (valid.length === 0) {
    return {
      median: null,
      min: null,
      max: null,
      variation: null,
      presentCount: 0,
      totalCount: values.length,
    };
  }
  const sorted = [...valid].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  return {
    median: Number(median.toFixed(2)),
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    variation: Number((max - min).toFixed(2)),
    presentCount: valid.length,
    totalCount: values.length,
  };
}

async function measureRouteOnce(browser, baseUrl, route) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  await page.addInitScript(() => {
    window.__kvPerf = { lcp: null, cls: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'largest-contentful-paint') {
            window.__kvPerf.lcp =
              window.__kvPerf.lcp === null ? entry.startTime : Math.max(window.__kvPerf.lcp, entry.startTime);
          } else if (entry.entryType === 'layout-shift' && !entry.hadRecentInput) {
            window.__kvPerf.cls += entry.value;
          }
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__kvPerf.cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
  });

  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: 'load' });
  const status = response ? response.status() : null;
  if (status !== 200) {
    await ctx.close();
    throw new Error(`Expected HTTP 200 for ${route}, got ${status}`);
  }
  await page.waitForTimeout(120);

  const navMetrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || null;
    const paints = performance.getEntriesByType('paint');
    const fcpEntry = paints.find((p) => p.name === 'first-contentful-paint');
    const fcp = fcpEntry ? fcpEntry.startTime : null;
    const resources = performance.getEntriesByType('resource');
    const encodedBodyBytes =
      (nav?.encodedBodySize ?? 0) + resources.reduce((acc, r) => acc + (r.encodedBodySize ?? 0), 0);
    const totalTransferBytes =
      (nav?.transferSize ?? 0) + resources.reduce((acc, r) => acc + (r.transferSize ?? 0), 0);
    return {
      ttfbMs: nav ? nav.responseStart - nav.requestStart : null,
      fcpMs: fcp,
      lcpMs: window.__kvPerf.lcp,
      cls: window.__kvPerf.cls,
      domContentLoadedMs: nav ? nav.domContentLoadedEventEnd : null,
      loadMs: nav ? nav.loadEventEnd : null,
      encodedBodyBytes,
      totalTransferBytes,
    };
  });

  // Synchronous JS event-dispatch duration for ThemeSwitcher (NOT user input delay or field INP)
  const syncEventDispatchMs = await page.evaluate(() => {
    const btn = document.querySelector('[data-theme-option="noir"]');
    if (!btn) return null;
    const t0 = performance.now();
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return performance.now() - t0;
  });

  await ctx.close();
  return { status, ...navMetrics, syncEventDispatchMs };
}

const args = parseArgs(process.argv.slice(2));
const { server, baseUrl } = await startIsolatedPreviewServer({ port: 0 });
const browser = await chromium.launch({ headless: true });

try {
  const results = {};
  for (const route of args.routes) {
    // 1 warmup pass
    await measureRouteOnce(browser, baseUrl, route);
    const runs = [];
    for (let i = 0; i < args.runs; i += 1) {
      runs.push(await measureRouteOnce(browser, baseUrl, route));
    }
    results[route] = {
      runsCount: runs.length,
      httpStatus: 200,
      ttfbMs: summarize(runs.map((r) => r.ttfbMs)),
      fcpMs: summarize(runs.map((r) => r.fcpMs)),
      lcpMs: summarize(runs.map((r) => r.lcpMs)),
      cls: summarize(runs.map((r) => r.cls)),
      domContentLoadedMs: summarize(runs.map((r) => r.domContentLoadedMs)),
      loadMs: summarize(runs.map((r) => r.loadMs)),
      encodedBodyBytes: summarize(runs.map((r) => r.encodedBodyBytes)),
      totalTransferBytes: summarize(runs.map((r) => r.totalTransferBytes)),
      syncEventDispatchMs: summarize(runs.map((r) => r.syncEventDispatchMs)),
    };
  }

  console.log(
    JSON.stringify(
      {
        label: args.label,
        methodology:
          'Headless Playwright Chromium lab runs over local loopback static server (1 warmup + N>=5 runs). Missing metrics are reported as null (never 0 or FCP-substituted). encodedBodyBytes tracks HTTP body bytes; totalTransferBytes includes response headers. syncEventDispatchMs measures synchronous MouseEvent dispatch on ThemeSwitcher only and is NOT user input delay or field INP.',
        browserVersion: browser.version(),
        timestamp: new Date().toISOString(),
        routes: results,
      },
      null,
      2
    )
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
