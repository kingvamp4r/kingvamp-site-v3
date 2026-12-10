import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'src', 'content', 'notes');
const PROJECTS_DIR = path.join(ROOT, 'src', 'content', 'projects');

const SENSITIVE_PATTERNS = [
  /wyse3040/i,
  /wyse-ts/i,
  /\/srv\/disk/,
  /\/srv\/storage/,
  /\/opt\/kingvamp/,
  /\/var\/www\/kingvamp/,
  /lucianlyliu/i,
  /liu_liyuan/i,
  /nwpu/i,
  /liyuan/i,
  /gho_[A-Za-z0-9_]+/,
  /eyJ[A-Za-z0-9_-]{20,}/,
];

function parseFrontmatter(raw, filePath) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error(`Missing YAML frontmatter in ${filePath}`);
  }
  const yamlText = match[1];
  const body = match[2];
  const data = {};
  for (const line of yamlText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const kv = trimmed.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else if (val.startsWith('[') && val.endsWith(']')) {
      val = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    } else if (val === 'true') {
      val = true;
    } else if (val === 'false') {
      val = false;
    }
    data[key] = val;
  }
  return { data, body };
}

function isValidIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
}

function readCollection(dir, collectionName) {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  return files.map((file) => {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const { data, body } = parseFrontmatter(raw, fullPath);
    return { file, fullPath, collectionName, data, body, raw };
  });
}

const errors = [];
const allEntries = [
  ...readCollection(NOTES_DIR, 'notes'),
  ...readCollection(PROJECTS_DIR, 'projects'),
];

const seenArchiveIds = new Set();
const seenSlugsByCollection = { notes: new Set(), projects: new Set() };
const publicArchiveIds = new Set();

for (const item of allEntries) {
  const { data, fullPath, collectionName, raw } = item;
  const expectedPrefix = collectionName === 'notes' ? /^N-\d{4,}$/ : /^P-\d{4,}$/;

  if (!data.archiveId || !expectedPrefix.test(String(data.archiveId))) {
    errors.push(`${fullPath}: invalid archiveId "${data.archiveId}"`);
  } else if (seenArchiveIds.has(data.archiveId)) {
    errors.push(`${fullPath}: duplicate archiveId "${data.archiveId}"`);
  } else {
    seenArchiveIds.add(data.archiveId);
  }

  if (!data.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(data.slug))) {
    errors.push(`${fullPath}: invalid slug "${data.slug}"`);
  } else if (seenSlugsByCollection[collectionName].has(data.slug)) {
    errors.push(`${fullPath}: duplicate slug "${data.slug}" in ${collectionName}`);
  } else {
    seenSlugsByCollection[collectionName].add(data.slug);
  }

  if (!isValidIsoDate(data.publishedAt)) {
    errors.push(`${fullPath}: invalid publishedAt "${data.publishedAt}"`);
  }
  if (data.updatedAt) {
    if (!isValidIsoDate(data.updatedAt)) {
      errors.push(`${fullPath}: invalid updatedAt "${data.updatedAt}"`);
    } else if (data.updatedAt < data.publishedAt) {
      errors.push(`${fullPath}: updatedAt (${data.updatedAt}) is earlier than publishedAt (${data.publishedAt})`);
    }
  }

  if (data.visibility !== 'public' && data.visibility !== 'draft') {
    errors.push(`${fullPath}: invalid visibility "${data.visibility}"`);
  }

  if (data.visibility === 'public') {
    publicArchiveIds.add(data.archiveId);
    for (const pattern of SENSITIVE_PATTERNS) {
      if (pattern.test(raw)) {
        errors.push(`${fullPath}: public entry matched sensitive pattern ${pattern}`);
      }
    }
  }
}

for (const item of allEntries) {
  if (item.data.visibility !== 'public') continue;
  const rels = Array.isArray(item.data.relatedIds) ? item.data.relatedIds : [];
  for (const relId of rels) {
    if (!publicArchiveIds.has(relId)) {
      errors.push(`${item.fullPath}: broken or non-public relatedId "${relId}"`);
    }
  }
}

const siteDataPath = path.join(ROOT, 'src', 'data', 'site.ts');
const siteDataRaw = fs.readFileSync(siteDataPath, 'utf8');
for (const pattern of SENSITIVE_PATTERNS) {
  if (pattern.test(siteDataRaw)) {
    errors.push(`${siteDataPath}: matched sensitive pattern ${pattern}`);
  }
}

if (errors.length > 0) {
  console.error('Content validation FAILED:');
  for (const err of errors) console.error(` - ${err}`);
  process.exit(1);
}

console.log(
  `Content validation PASSED (${allEntries.length} content files checked, ${publicArchiveIds.size} public IDs).`
);
