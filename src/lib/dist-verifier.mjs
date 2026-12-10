import fs from 'node:fs';
import path from 'node:path';
import { SENSITIVE_PATTERNS } from './archive-contracts.mjs';

export const REQUIRED_CORE_FILES = [
  'index.html',
  'notes/index.html',
  'projects/index.html',
  'lab/index.html',
  'about/index.html',
  'infrastructure/index.html',
  'changelog/index.html',
  '404.html',
  'favicon.svg',
];

export const FIXTURE_DIST_FILES = [
  'notes/sample-katex-theorem/index.html',
  'notes/sample-computing-note/index.html',
  'notes/sample-long-title-no-cover/index.html',
  'notes/sample-note-04/index.html',
  'notes/sample-note-05/index.html',
  'notes/sample-note-06/index.html',
  'projects/sample-archive-foundation/index.html',
  'projects/sample-editorial-catalogue/index.html',
  'design-specimen/index.html',
];

export const DIST_SENSITIVE_CANARIES = [
  /CANARY_DRAFT_NEVER_PUBLISH/,
  /draft-internal-only/,
  /typeofpsnlty/,
  ...SENSITIVE_PATTERNS,
];

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

export function computeExpectedFeaturedIds(publicEntries, featuredIds = [], limit = 3) {
  const byId = new Map(publicEntries.map((e) => [e.data.archiveId, e]));
  const chosen = [];
  const seen = new Set();

  for (const id of featuredIds) {
    const match = byId.get(id);
    if (match && !seen.has(id)) {
      chosen.push(id);
      seen.add(id);
    }
  }

  const remaining = publicEntries
    .filter((e) => Boolean(e.data.featured) && !seen.has(e.data.archiveId))
    .sort((a, b) => {
      const orderA = a.data.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.data.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      const dateDiff = String(b.data.publishedAt).localeCompare(String(a.data.publishedAt));
      if (dateDiff !== 0) return dateDiff;
      return String(a.data.archiveId).localeCompare(String(b.data.archiveId));
    });

  for (const e of remaining) {
    if (chosen.length >= limit) break;
    chosen.push(e.data.archiveId);
    seen.add(e.data.archiveId);
  }

  return chosen.slice(0, limit);
}

export function verifyDistOutput({
  distDir,
  withFixtures = false,
  entries = [],
  approvedConfig = null,
}) {
  if (!fs.existsSync(distDir)) {
    return {
      errors: [`dist directory does not exist: ${distDir}`],
      htmlCount: 0,
      expectedFeaturedIds: [],
      publicProductionCount: 0,
    };
  }

  const errors = [];

  for (const rel of REQUIRED_CORE_FILES) {
    if (!fs.existsSync(path.join(distDir, rel))) {
      errors.push(`Missing required dist file: ${rel}`);
    }
  }

  const fixtureRelSet = new Set(FIXTURE_DIST_FILES);
  for (const e of entries) {
    if (e.data.fixture && e.data.visibility === 'public') {
      const rel =
        e.collectionName === 'notes'
          ? `notes/${e.data.slug}/index.html`
          : `projects/${e.data.slug}/index.html`;
      fixtureRelSet.add(rel);
    }
  }

  for (const rel of fixtureRelSet) {
    const exists = fs.existsSync(path.join(distDir, rel));
    if (withFixtures && !exists) {
      errors.push(`Expected fixture route missing when PUBLIC_INCLUDE_FIXTURES=1: ${rel}`);
    }
    if (!withFixtures && exists) {
      errors.push(`Fixture route leaked into clean production build: ${rel}`);
    }
  }

  // Verify draft entries never appear in dist regardless of fixture flag
  for (const e of entries) {
    if (e.data.visibility === 'draft') {
      const draftRel =
        e.collectionName === 'notes'
          ? `notes/${e.data.slug}/index.html`
          : `projects/${e.data.slug}/index.html`;
      if (fs.existsSync(path.join(distDir, draftRel))) {
        errors.push(`Draft route leaked into build output: ${draftRel}`);
      }
    }
  }

  const allDistFiles = walkFiles(distDir);
  const htmlFiles = allDistFiles.filter((f) => f.endsWith('.html'));
  const titles = new Map();

  for (const file of htmlFiles) {
    const rel = path.relative(distDir, file);
    const html = fs.readFileSync(file, 'utf8');

    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      errors.push(`${rel}: missing <title>`);
    } else {
      const title = titleMatch[1].trim();
      if (titles.has(title)) {
        errors.push(`${rel}: duplicate <title> "${title}" (also on ${titles.get(title)})`);
      } else {
        titles.set(title, rel);
      }
    }

    if (!/<link[^>]+rel="canonical"[^>]+href="https:\/\/kingvamp\.asia\//i.test(html)) {
      errors.push(`${rel}: missing or invalid canonical URL`);
    }

    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1Count !== 1) {
      errors.push(`${rel}: expected exactly 1 <h1>, found ${h1Count}`);
    }
  }

  const homeHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  if (/class="[^"]*route-view/.test(homeHtml) || /长公式横向溢出测试/.test(homeHtml)) {
    errors.push('index.html: contains hidden SPA route-view or unrelated full article body');
  }

  if (/note-01|note-02|note-03/.test(homeHtml)) {
    errors.push('index.html: retired placeholder note IDs found in homepage/hash map');
  }

  const publicProductionEntries = entries.filter(
    (e) => e.data.visibility === 'public' && !e.data.fixture
  );
  const expectedFeaturedIds = withFixtures
    ? computeExpectedFeaturedIds(
        entries.filter((e) => e.data.visibility === 'public'),
        ['P-9001', 'N-9001', 'N-9003']
      )
    : computeExpectedFeaturedIds(
        publicProductionEntries,
        approvedConfig?.featuredIds || []
      );

  if (!withFixtures) {
    if (/Dev Fixture/i.test(homeHtml)) {
      errors.push('index.html: dev fixture text leaked into clean production build');
    }

    // Verify all published production entries actually exist in dist
    for (const e of publicProductionEntries) {
      const pubRel =
        e.collectionName === 'notes'
          ? `notes/${e.data.slug}/index.html`
          : `projects/${e.data.slug}/index.html`;
      if (!fs.existsSync(path.join(distDir, pubRel))) {
        errors.push(`Expected published production route missing: ${pubRel}`);
      }
    }

    const expectedRecentCount = Math.min(6, publicProductionEntries.length);
    const recentMatches = homeHtml.match(/class="recent-row"/g) || [];
    if (recentMatches.length !== expectedRecentCount) {
      errors.push(
        `index.html: expected ${expectedRecentCount} recent-row entries in production, found ${recentMatches.length}`
      );
    }

    const hasFeaturedSection = /id="featured"/.test(homeHtml);
    if (expectedFeaturedIds.length === 0 && hasFeaturedSection) {
      errors.push('index.html: unexpected #featured section when zero featured entries exist');
    } else if (expectedFeaturedIds.length > 0) {
      if (!hasFeaturedSection) {
        errors.push('index.html: expected #featured section missing for approved/featured entries');
      }
      for (const featId of expectedFeaturedIds) {
        if (!homeHtml.includes(featId)) {
          errors.push(`index.html: expected featured entry ${featId} missing from #featured`);
        }
      }
    }
  } else {
    const recentMatches = homeHtml.match(/class="recent-row"/g) || [];
    if (recentMatches.length !== 6) {
      errors.push(
        `index.html: expected exactly 6 recent-row entries in fixture mode, found ${recentMatches.length}`
      );
    }
    if (!homeHtml.includes('P-9001') || !homeHtml.includes('N-9001') || !homeHtml.includes('N-9003')) {
      errors.push('index.html: expected featured items (P-9001, N-9001, N-9003) missing from homepage');
    }

    const katexPath = path.join(distDir, 'notes/sample-katex-theorem/index.html');
    if (fs.existsSync(katexPath)) {
      const katexNote = fs.readFileSync(katexPath, 'utf8');
      if (!katexNote.includes('class="katex"') || !katexNote.includes('class="katex-display"')) {
        errors.push('notes/sample-katex-theorem/index.html: missing build-time KaTeX output');
      }
    }
  }

  for (const file of allDistFiles) {
    if (!/\.(html|js|css|svg|json|xml|txt)$/i.test(file)) continue;
    const rel = path.relative(distDir, file);
    const content = fs.readFileSync(file, 'utf8');
    for (const canary of DIST_SENSITIVE_CANARIES) {
      if (canary.test(content)) {
        errors.push(`${rel}: matched forbidden/sensitive pattern ${canary}`);
      }
    }
    if (
      !withFixtures &&
      (/\[.*占位.*\]/.test(content) || /Dev Fixture/i.test(content) || /\b[NP]-9\d{3}\b/.test(content))
    ) {
      errors.push(`${rel}: placeholder, dev fixture text, or fixture ID leaked into clean production build`);
    }
  }

  return {
    errors,
    htmlCount: htmlFiles.length,
    expectedFeaturedIds,
    publicProductionCount: publicProductionEntries.length,
  };
}
