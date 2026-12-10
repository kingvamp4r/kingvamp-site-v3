import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const WITH_FIXTURES = process.env.PUBLIC_INCLUDE_FIXTURES === '1';

const REQUIRED_CORE_FILES = [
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

const FIXTURE_FILES = [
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

const SENSITIVE_CANARIES = [
  /CANARY_DRAFT_NEVER_PUBLISH/,
  /draft-internal-only/,
  /wyse3040/i,
  /wyse-ts/i,
  /\/srv\/disk/,
  /\/srv\/storage/,
  /\/opt\/kingvamp/,
  /\/var\/www\/kingvamp/,
  /:876[5-8]/,
  /:8787/,
  /:8791/,
  /\/ics_admin\//,
  /\/mailtrack\//,
  /\/monitor\//,
  /typeofpsnlty/,
  /lucianlyliu/i,
  /liu_liyuan/i,
  /nwpu/i,
  /liyuan/i,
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

if (!fs.existsSync(DIST)) {
  console.error('dist/ directory does not exist. Run build first.');
  process.exit(1);
}

const errors = [];

for (const rel of REQUIRED_CORE_FILES) {
  if (!fs.existsSync(path.join(DIST, rel))) {
    errors.push(`Missing required dist file: ${rel}`);
  }
}

for (const rel of FIXTURE_FILES) {
  const exists = fs.existsSync(path.join(DIST, rel));
  if (WITH_FIXTURES && !exists) {
    errors.push(`Expected fixture route missing when PUBLIC_INCLUDE_FIXTURES=1: ${rel}`);
  }
  if (!WITH_FIXTURES && exists) {
    errors.push(`Fixture route leaked into clean production build: ${rel}`);
  }
}

const allDistFiles = walkFiles(DIST);
const htmlFiles = allDistFiles.filter((f) => f.endsWith('.html'));
const titles = new Map();

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file);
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

const homeHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (/class="[^"]*route-view/.test(homeHtml) || /长公式横向溢出测试/.test(homeHtml)) {
  errors.push('index.html: contains hidden SPA route-view or unrelated full article body');
}

// Verify retired placeholder IDs never enter legacyHashMap in either mode
if (/note-01|note-02|note-03/.test(homeHtml)) {
  errors.push('index.html: retired placeholder note IDs found in homepage/hash map');
}

// Verify clean production homepage omits dev fixtures and empty featured block
if (!WITH_FIXTURES) {
  if (/Dev Fixture/i.test(homeHtml) || /id="featured"/.test(homeHtml)) {
    errors.push('index.html: unapproved fixture content or empty featured section leaked into clean production build');
  }
} else {
  const recentMatches = homeHtml.match(/class="recent-row"/g) || [];
  if (recentMatches.length !== 6) {
    errors.push(`index.html: expected exactly 6 recent-row entries in fixture mode, found ${recentMatches.length}`);
  }
  if (!homeHtml.includes('P-9001') || !homeHtml.includes('N-9001') || !homeHtml.includes('N-9003')) {
    errors.push('index.html: expected featured items (P-9001, N-9001, N-9003) missing from homepage');
  }
}

if (WITH_FIXTURES) {
  const katexPath = path.join(DIST, 'notes/sample-katex-theorem/index.html');
  if (fs.existsSync(katexPath)) {
    const katexNote = fs.readFileSync(katexPath, 'utf8');
    if (!katexNote.includes('class="katex"') || !katexNote.includes('class="katex-display"')) {
      errors.push('notes/sample-katex-theorem/index.html: missing build-time KaTeX output');
    }
  }
}

for (const file of allDistFiles) {
  if (!/\.(html|js|css|svg|json|xml|txt)$/i.test(file)) continue;
  const rel = path.relative(DIST, file);
  const content = fs.readFileSync(file, 'utf8');
  for (const canary of SENSITIVE_CANARIES) {
    if (canary.test(content)) {
      errors.push(`${rel}: matched forbidden/sensitive pattern ${canary}`);
    }
  }
  if (!WITH_FIXTURES && (/\[.*占位.*\]/.test(content) || /Dev Fixture/i.test(content) || /\b[NP]-9\d{3}\b/.test(content))) {
    errors.push(`${rel}: placeholder, dev fixture text, or fixture ID leaked into clean production build`);
  }
}

if (errors.length > 0) {
  console.error(`dist verification FAILED (WITH_FIXTURES=${WITH_FIXTURES}):`);
  for (const err of errors) console.error(` - ${err}`);
  process.exit(1);
}

console.log(
  `dist verification PASSED (WITH_FIXTURES=${WITH_FIXTURES}, ${htmlFiles.length} HTML pages checked).`
);
