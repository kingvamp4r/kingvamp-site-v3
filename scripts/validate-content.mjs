import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'src', 'content', 'notes');
const PROJECTS_DIR = path.join(ROOT, 'src', 'content', 'projects');

const RETIRED_PLACEHOLDER_SLUGS = new Set(['note-01', 'note-02', 'note-03']);
const RESERVED_STATIC_HASH_KEYS = new Set(['/', '/notes', '/tools', '/services', '/about']);

const SENSITIVE_PATTERNS = [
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
  /lucianlyliu/i,
  /liu_liyuan/i,
  /nwpu/i,
  /liyuan/i,
  /gho_[A-Za-z0-9_]+/,
  /eyJ[A-Za-z0-9_-]{20,}/,
];

function walkMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(full));
    } else if (entry.isFile() && /\.mdx?$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function parseFrontmatter(raw, filePath) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error(`Missing YAML frontmatter in ${filePath}`);
  }
  const parsed = parseYaml(match[1]);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Frontmatter in ${filePath} must be a YAML mapping`);
  }
  return { data: parsed, body: match[2] };
}

function isValidIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
}

function isSafeUrl(val) {
  if (typeof val !== 'string' || !val.length) return false;
  if (val.startsWith('/')) return !val.startsWith('//');
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function readCollection(dir, collectionName) {
  return walkMarkdownFiles(dir).map((fullPath) => {
    const raw = fs.readFileSync(fullPath, 'utf8');
    const { data, body } = parseFrontmatter(raw, fullPath);
    return { fullPath, collectionName, data, body, raw };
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
const noteHashKeys = new Map();

function registerNoteHashKey(key, target, owner) {
  const normalized = key.length > 1 ? key.replace(/\/+$/, '') : '/';
  if (RESERVED_STATIC_HASH_KEYS.has(normalized)) {
    errors.push(`${owner}: hash key "${normalized}" collides with static hash route`);
    return;
  }
  if (noteHashKeys.has(normalized)) {
    errors.push(
      `${owner}: hash key "${normalized}" collides with existing mapping from ${noteHashKeys.get(normalized)}`
    );
    return;
  }
  noteHashKeys.set(normalized, `${owner} -> ${target}`);
}

for (const item of allEntries) {
  const { data, fullPath, collectionName, raw } = item;
  const relPath = path.relative(ROOT, fullPath);
  const expectedPrefix = collectionName === 'notes' ? /^N-\d{4,}$/ : /^P-\d{4,}$/;

  if (!data.archiveId || !expectedPrefix.test(String(data.archiveId))) {
    errors.push(`${relPath}: invalid archiveId "${data.archiveId}"`);
  } else if (seenArchiveIds.has(data.archiveId)) {
    errors.push(`${relPath}: duplicate archiveId "${data.archiveId}"`);
  } else {
    seenArchiveIds.add(data.archiveId);
  }

  if (!data.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(data.slug))) {
    errors.push(`${relPath}: invalid slug "${data.slug}"`);
  } else if (seenSlugsByCollection[collectionName].has(data.slug)) {
    errors.push(`${relPath}: duplicate slug "${data.slug}" in ${collectionName}`);
  } else {
    seenSlugsByCollection[collectionName].add(data.slug);
  }

  if (RETIRED_PLACEHOLDER_SLUGS.has(String(data.slug))) {
    errors.push(`${relPath}: slug "${data.slug}" uses a retired placeholder slug`);
  }

  if (!isValidIsoDate(data.publishedAt)) {
    errors.push(`${relPath}: invalid publishedAt "${data.publishedAt}"`);
  }
  if (data.updatedAt !== undefined) {
    if (!isValidIsoDate(data.updatedAt)) {
      errors.push(`${relPath}: invalid updatedAt "${data.updatedAt}"`);
    } else if (data.updatedAt < data.publishedAt) {
      errors.push(`${relPath}: updatedAt (${data.updatedAt}) is earlier than publishedAt (${data.publishedAt})`);
    }
  }

  if (data.visibility !== 'public' && data.visibility !== 'draft') {
    errors.push(`${relPath}: invalid visibility "${data.visibility}"`);
  }

  for (const urlField of ['pdfUrl', 'repoUrl', 'demoUrl']) {
    if (data[urlField] !== undefined && !isSafeUrl(data[urlField])) {
      errors.push(`${relPath}: unsafe ${urlField} "${data[urlField]}"`);
    }
  }

  if (data.aliases !== undefined && !Array.isArray(data.aliases)) {
    errors.push(`${relPath}: aliases must be an array`);
  }

  if (collectionName === 'notes') {
    const target = `/notes/${data.slug}/`;
    registerNoteHashKey(`/notes/${data.slug}`, target, `${relPath} (slug)`);
    registerNoteHashKey(`/notes/${data.archiveId}`, target, `${relPath} (archiveId)`);
    if (Array.isArray(data.aliases)) {
      for (const alias of data.aliases) {
        if (typeof alias !== 'string' || !alias.trim()) {
          errors.push(`${relPath}: invalid empty alias`);
          continue;
        }
        if (RETIRED_PLACEHOLDER_SLUGS.has(alias)) {
          errors.push(`${relPath}: alias "${alias}" collides with retired placeholder slug`);
          continue;
        }
        registerNoteHashKey(`/notes/${alias}`, target, `${relPath} (alias "${alias}")`);
      }
    }
  }

  if (data.visibility === 'public') {
    publicArchiveIds.add(data.archiveId);
    for (const pattern of SENSITIVE_PATTERNS) {
      if (pattern.test(raw)) {
        errors.push(`${relPath}: public entry matched sensitive pattern ${pattern}`);
      }
    }
  }
}

for (const item of allEntries) {
  if (item.data.visibility !== 'public') continue;
  const rels = Array.isArray(item.data.relatedIds) ? item.data.relatedIds : [];
  for (const relId of rels) {
    if (!publicArchiveIds.has(relId)) {
      errors.push(`${path.relative(ROOT, item.fullPath)}: broken or non-public relatedId "${relId}"`);
    }
  }
}

const siteDataPath = path.join(ROOT, 'src', 'data', 'site.ts');
const siteDataRaw = fs.readFileSync(siteDataPath, 'utf8');
for (const pattern of SENSITIVE_PATTERNS) {
  if (pattern.test(siteDataRaw)) {
    errors.push(`${path.relative(ROOT, siteDataPath)}: matched sensitive pattern ${pattern}`);
  }
}

// Validate Lab & compatibility accession ID uniqueness (L-0001..L-0008+)
const siteMod = await import(new URL('../src/data/site.ts', import.meta.url).href);
const seenLabIds = new Set();
const seenLabSlugs = new Set();
for (const tool of [...(siteMod.LAB_TOOLS || []), ...(siteMod.COMPATIBILITY_ACCESSIONS || [])]) {
  if (!/^L-\d{4,}$/.test(tool.archiveId)) {
    errors.push(`site.ts: invalid lab accession ID "${tool.archiveId}"`);
  } else if (seenLabIds.has(tool.archiveId)) {
    errors.push(`site.ts: duplicate lab accession ID "${tool.archiveId}"`);
  } else {
    seenLabIds.add(tool.archiveId);
  }
  if (seenLabSlugs.has(tool.slug)) {
    errors.push(`site.ts: duplicate lab slug "${tool.slug}"`);
  } else {
    seenLabSlugs.add(tool.slug);
  }
}
const compatById = new Map((siteMod.COMPATIBILITY_ACCESSIONS || []).map((c) => [c.archiveId, c.slug]));
if (compatById.get('L-0007') !== 'typeofpsnlty') {
  errors.push('site.ts: L-0007 must remain permanently assigned to typeofpsnlty in COMPATIBILITY_ACCESSIONS');
}

if (errors.length > 0) {
  console.error('Content validation FAILED:');
  for (const err of errors) console.error(` - ${err}`);
  process.exit(1);
}

console.log(
  `Content validation PASSED (${allEntries.length} content files checked recursively via YAML parser, ${publicArchiveIds.size} public IDs, ${noteHashKeys.size} unique note hash keys).`
);
