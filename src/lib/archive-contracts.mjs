import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

export const FIXTURE_ID_MIN = 9000;
export const SUPPORTED_CONTENT_EXTENSIONS = ['.md'];
export const ALLOWED_IMAGE_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg', '.avif', '.svg'];
export const ALLOWED_CATEGORIES = new Set([
  'mathematics',
  'computing',
  'architecture',
  'research',
  'tools',
]);

export const RETIRED_PLACEHOLDER_SLUGS = new Set(['note-01', 'note-02', 'note-03']);
export const RESERVED_STATIC_HASH_KEYS = new Set(['/', '/notes', '/tools', '/services', '/about']);

export const PERMANENT_LAB_IDENTITIES = new Map([
  ['L-0001', 'resume-builder'],
  ['L-0002', 'kv-workspace'],
  ['L-0003', 'poem-index'],
  ['L-0004', 'hitman-wiki'],
  ['L-0005', 'cumcm-workflow'],
  ['L-0006', 'exif-editor'],
  ['L-0007', 'typeofpsnlty'],
  ['L-0008', 'kingvamp-site-mcp'],
]);

export const SENSITIVE_PATTERNS = [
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

const MEANINGLESS_ALT_REGEX =
  /^(image|img|photo|picture|cover|placeholder|thumbnail|screenshot|graphic|diagram|图|图片|照片|封面|插图|示意图|占位|占位图|todo)$/i;

export function isValidIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
}

function decodeMultiPass(val) {
  let prev = val;
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(prev);
      if (next === prev) break;
      prev = next;
    } catch {
      return null;
    }
  }
  return prev;
}

function hasUnsafePathTokens(pathPart) {
  if (/\\/.test(pathPart) || /%5c/i.test(pathPart) || /%2f/i.test(pathPart)) return true;
  if (/[\u0000-\u001F\u007F\s]/.test(pathPart)) return true;
  const segments = pathPart.split('/');
  for (const seg of segments) {
    if (seg === '.' || seg === '..') return true;
    const decoded = decodeMultiPass(seg);
    if (decoded === null) return true;
    if (decoded === '.' || decoded === '..' || /[\/\\]/.test(decoded)) return true;
  }
  return false;
}

export function isSafeInternalRoute(val) {
  if (typeof val !== 'string' || !val.startsWith('/') || val.startsWith('//') || val.startsWith('/\\')) {
    return false;
  }
  if (/[\u0000-\u001F\u007F\s\\]/.test(val)) return false;
  const qIdx = val.indexOf('?');
  const hIdx = val.indexOf('#');
  const cut = [qIdx, hIdx].filter((n) => n >= 0);
  const pathPart = cut.length > 0 ? val.slice(0, Math.min(...cut)) : val;
  if (!pathPart.startsWith('/')) return false;
  return !hasUnsafePathTokens(pathPart);
}

export function isSafePublicAssetPath(val, allowedExtensions = null) {
  if (typeof val !== 'string' || !val.startsWith('/') || val.startsWith('//') || val.startsWith('/\\')) {
    return false;
  }
  if (val.includes('?') || val.includes('#')) return false;
  if (hasUnsafePathTokens(val)) return false;
  if (allowedExtensions) {
    const ext = path.extname(val).toLowerCase();
    return allowedExtensions.includes(ext);
  }
  return true;
}

export function isSafeHttpUrl(val) {
  if (typeof val !== 'string' || !/^https?:\/\//i.test(val)) return false;
  if (/[\u0000-\u001F\u007F\s\\]/.test(val)) return false;
  try {
    const u = new URL(val);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (!u.hostname || u.username || u.password) return false;
    if (hasUnsafePathTokens(u.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeContactHref(val) {
  if (typeof val !== 'string' || !val.length || /[\u0000-\u001F\u007F\s\\]/.test(val)) return false;
  if (/^mailto:/i.test(val)) {
    return /^mailto:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(val);
  }
  return isSafeHttpUrl(val) || isSafeInternalRoute(val);
}

export function isSafeUrl(val, { allowMailto = false, kind = 'any' } = {}) {
  if (typeof val !== 'string' || !val.length) return false;
  if (kind === 'route') return isSafeInternalRoute(val);
  if (kind === 'http') return isSafeHttpUrl(val);
  if (kind === 'asset') return val.startsWith('/') ? isSafePublicAssetPath(val) : isSafeHttpUrl(val);
  if (kind === 'contact' || allowMailto) return isSafeContactHref(val);
  return isSafeInternalRoute(val) || isSafeHttpUrl(val);
}

export function parseArchiveNumericId(archiveId) {
  const m = String(archiveId || '').match(/^[NPGL]-(\d{4,})$/);
  return m ? Number(m[1]) : null;
}

export function parseFrontmatter(raw, filePath) {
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

export function discoverCollectionFiles(dir, collectionName) {
  const files = [];
  const errors = [];
  if (!fs.existsSync(dir)) return { files, errors };

  function walk(current) {
    const dirEntries = fs
      .readdirSync(current, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of dirEntries) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        errors.push(`${collectionName}: symlink not allowed inside content directory (${full})`);
        continue;
      }
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SUPPORTED_CONTENT_EXTENSIONS.includes(ext)) {
          files.push(full);
        } else if (!entry.name.startsWith('.')) {
          errors.push(
            `${collectionName}: unsupported content file "${full}" (Astro collections only load ${SUPPORTED_CONTENT_EXTENSIONS.join(', ')})`
          );
        }
      }
    }
  }

  walk(dir);
  return { files, errors };
}

function verifyLocalPublicAsset({ assetPath, publicDir, allowedExtensions, label, errors }) {
  if (assetPath.includes('?') || assetPath.includes('#')) {
    errors.push(`${label}: local public asset path "${assetPath}" must not include query or hash fragments`);
    return;
  }
  const ext = path.extname(assetPath).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    errors.push(
      `${label}: local asset "${assetPath}" has disallowed extension "${ext || '(none)'}" (allowed: ${allowedExtensions.join(', ')})`
    );
    return;
  }
  if (!publicDir || !fs.existsSync(publicDir)) {
    errors.push(`${label}: public directory missing while verifying local asset "${assetPath}"`);
    return;
  }
  const resolvedPublic = path.resolve(publicDir);
  const resolvedTarget = path.resolve(resolvedPublic, `.${assetPath}`);
  if (!resolvedTarget.startsWith(resolvedPublic + path.sep)) {
    errors.push(`${label}: local asset "${assetPath}" escapes public directory`);
    return;
  }
  if (!fs.existsSync(resolvedTarget)) {
    errors.push(`${label}: local asset "${assetPath}" not found in public/`);
    return;
  }
  const stat = fs.statSync(resolvedTarget);
  if (!stat.isFile()) {
    errors.push(`${label}: local asset "${assetPath}" is not a regular file`);
    return;
  }
  const realPublic = fs.realpathSync(resolvedPublic);
  const realTarget = fs.realpathSync(resolvedTarget);
  if (!realTarget.startsWith(realPublic + path.sep)) {
    errors.push(`${label}: local asset "${assetPath}" symlink escapes public directory`);
  }
}

export function validateArchiveEntries({ rootDir, notesDir, projectsDir, publicDir }) {
  const errors = [];
  const entries = [];

  for (const [collectionName, dir] of [
    ['notes', notesDir],
    ['projects', projectsDir],
  ]) {
    const discovery = discoverCollectionFiles(dir, collectionName);
    errors.push(...discovery.errors);
    for (const fullPath of discovery.files) {
      const raw = fs.readFileSync(fullPath, 'utf8');
      try {
        const { data, body } = parseFrontmatter(raw, path.relative(rootDir, fullPath));
        entries.push({ fullPath, collectionName, data, body, raw });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  const seenArchiveIds = new Set();
  const seenSlugsByCollection = { notes: new Set(), projects: new Set() };
  const publicArchiveIds = new Set();
  const publicProductionIds = new Set();
  const publicFixtureIds = new Set();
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

  for (const item of entries) {
    const { data, fullPath, collectionName, raw } = item;
    const relPath = path.relative(rootDir, fullPath);
    const expectedPrefix = collectionName === 'notes' ? /^N-\d{4,}$/ : /^P-\d{4,}$/;
    const isFixture = Boolean(data.fixture);

    if (data.fixture !== undefined && typeof data.fixture !== 'boolean') {
      errors.push(`${relPath}: fixture must be a boolean`);
    }

    if (!data.archiveId || !expectedPrefix.test(String(data.archiveId))) {
      errors.push(`${relPath}: invalid archiveId "${data.archiveId}"`);
    } else if (seenArchiveIds.has(data.archiveId)) {
      errors.push(`${relPath}: duplicate archiveId "${data.archiveId}"`);
    } else {
      seenArchiveIds.add(data.archiveId);
      const numericId = parseArchiveNumericId(data.archiveId);
      if (numericId !== null) {
        if (isFixture && numericId < FIXTURE_ID_MIN) {
          errors.push(
            `${relPath}: dev fixture archiveId "${data.archiveId}" cannot reserve production ID range (< ${FIXTURE_ID_MIN})`
          );
        } else if (!isFixture && numericId >= FIXTURE_ID_MIN) {
          errors.push(
            `${relPath}: production archiveId "${data.archiveId}" cannot use reserved dev-fixture ID range (>= ${FIXTURE_ID_MIN})`
          );
        }
      }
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

    if (typeof data.title !== 'string' || !data.title.trim()) {
      errors.push(`${relPath}: title must be a non-empty string`);
    }
    if (typeof data.summary !== 'string' || !data.summary.trim()) {
      errors.push(`${relPath}: summary must be a non-empty string`);
    }

    if (!isValidIsoDate(data.publishedAt)) {
      errors.push(`${relPath}: invalid publishedAt "${data.publishedAt}"`);
    }
    if (data.updatedAt !== undefined) {
      if (!isValidIsoDate(data.updatedAt)) {
        errors.push(`${relPath}: invalid updatedAt "${data.updatedAt}"`);
      } else if (typeof data.publishedAt === 'string' && data.updatedAt < data.publishedAt) {
        errors.push(`${relPath}: updatedAt (${data.updatedAt}) is earlier than publishedAt (${data.publishedAt})`);
      }
    }

    if (!data.category || !ALLOWED_CATEGORIES.has(String(data.category))) {
      errors.push(`${relPath}: invalid or unmapped category "${data.category}"`);
    }

    if (data.tags !== undefined) {
      if (!Array.isArray(data.tags) || data.tags.some((t) => typeof t !== 'string' || !t.trim())) {
        errors.push(`${relPath}: tags must be an array of non-empty strings`);
      }
    }

    if (data.visibility !== 'public' && data.visibility !== 'draft') {
      errors.push(`${relPath}: invalid visibility "${data.visibility}"`);
    }

    if (data.chapter !== undefined && (!Number.isInteger(data.chapter) || data.chapter <= 0)) {
      errors.push(`${relPath}: chapter must be a positive integer`);
    }
    if (data.order !== undefined && (!Number.isInteger(data.order) || data.order <= 0)) {
      errors.push(`${relPath}: order must be a positive integer`);
    }
    for (const strOpt of ['series', 'course', 'chapterTitle']) {
      if (data[strOpt] !== undefined && (typeof data[strOpt] !== 'string' || !data[strOpt].trim())) {
        errors.push(`${relPath}: ${strOpt} must be a non-empty string when present`);
      }
    }

    if (collectionName === 'projects' && data.status !== undefined) {
      if (!['active', 'experimental', 'maintenance', 'archived'].includes(String(data.status))) {
        errors.push(`${relPath}: invalid project status "${data.status}"`);
      }
    }

    for (const urlField of ['pdfUrl', 'repoUrl', 'demoUrl']) {
      const val = data[urlField];
      if (val === undefined) continue;
      const expectedKind = urlField === 'pdfUrl' ? 'asset' : urlField === 'repoUrl' ? 'http' : 'any';
      if (!isSafeUrl(val, { kind: expectedKind })) {
        errors.push(`${relPath}: unsafe ${urlField} "${val}"`);
        continue;
      }
      if (val.startsWith('/')) {
        if (data.visibility === 'draft' || isFixture) {
          errors.push(
            `${relPath}: draft or fixture entries must not reference static public/ files (${urlField}: "${val}")`
          );
        } else if (urlField === 'pdfUrl') {
          verifyLocalPublicAsset({
            assetPath: val,
            publicDir,
            allowedExtensions: ['.pdf'],
            label: `${relPath} (pdfUrl)`,
            errors,
          });
        }
      }
    }

    if (data.cover !== undefined) {
      if (!data.cover || typeof data.cover !== 'object' || Array.isArray(data.cover)) {
        errors.push(`${relPath}: cover must be an object`);
      } else {
        const cov = data.cover;
        if (typeof cov.alt !== 'string' || !cov.alt.trim()) {
          errors.push(`${relPath}: cover.alt must be a non-empty string`);
        } else if (MEANINGLESS_ALT_REGEX.test(cov.alt.trim())) {
          errors.push(`${relPath}: cover.alt "${cov.alt}" is a generic placeholder rather than meaningful description`);
        }

        const aspect = cov.aspect ?? 'landscape';
        if (aspect !== 'landscape' && aspect !== 'portrait') {
          errors.push(`${relPath}: cover.aspect must be "landscape" or "portrait"`);
        }

        if (cov.width !== undefined && (!Number.isInteger(cov.width) || cov.width <= 0)) {
          errors.push(`${relPath}: cover.width must be a positive integer`);
        }
        if (cov.height !== undefined && (!Number.isInteger(cov.height) || cov.height <= 0)) {
          errors.push(`${relPath}: cover.height must be a positive integer`);
        }
        if (Number.isInteger(cov.width) && Number.isInteger(cov.height)) {
          if (aspect === 'landscape' && cov.width < cov.height) {
            errors.push(`${relPath}: landscape cover dimensions (${cov.width}x${cov.height}) must satisfy width >= height`);
          }
          if (aspect === 'portrait' && cov.height < cov.width) {
            errors.push(`${relPath}: portrait cover dimensions (${cov.width}x${cov.height}) must satisfy height >= width`);
          }
        }

        if (cov.fixturePlate !== undefined) {
          if (!isFixture) {
            errors.push(`${relPath}: production entries cannot use dev-only cover.fixturePlate`);
          }
          if (cov.fixturePlate !== 'landscape-grid' && cov.fixturePlate !== 'portrait-arch') {
            errors.push(`${relPath}: invalid cover.fixturePlate "${cov.fixturePlate}"`);
          }
        }

        if (cov.src !== undefined) {
          if (!isSafeUrl(cov.src, { kind: 'asset' })) {
            errors.push(`${relPath}: unsafe cover.src "${cov.src}"`);
          } else if (cov.src.startsWith('/')) {
            if (data.visibility === 'draft' || isFixture) {
              errors.push(
                `${relPath}: draft or fixture entries must not reference static public/ cover assets ("${cov.src}")`
              );
            } else {
              verifyLocalPublicAsset({
                assetPath: cov.src,
                publicDir,
                allowedExtensions: ALLOWED_IMAGE_EXTENSIONS,
                label: `${relPath} (cover.src)`,
                errors,
              });
            }
          }
          if (!isFixture && (!Number.isInteger(cov.width) || !Number.isInteger(cov.height))) {
            errors.push(`${relPath}: production cover.src requires explicit integer width and height`);
          }
        } else if (!isFixture) {
          errors.push(`${relPath}: production cover requires cover.src (or remove cover for typographic presentation)`);
        } else if (!cov.fixturePlate) {
          errors.push(`${relPath}: fixture cover must define either cover.src or cover.fixturePlate`);
        }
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
          if (typeof alias !== 'string' || !alias.trim() || /\s|\//.test(alias)) {
            errors.push(`${relPath}: invalid alias "${alias}"`);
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
      if (isFixture) {
        publicFixtureIds.add(data.archiveId);
      } else {
        publicProductionIds.add(data.archiveId);
      }
      for (const pattern of SENSITIVE_PATTERNS) {
        if (pattern.test(raw)) {
          errors.push(`${relPath}: public entry matched sensitive pattern ${pattern}`);
        }
      }
    }
  }

  for (const item of entries) {
    if (item.data.visibility !== 'public') continue;
    const relPath = path.relative(rootDir, item.fullPath);
    const rels = Array.isArray(item.data.relatedIds) ? item.data.relatedIds : [];
    const isFixture = Boolean(item.data.fixture);
    for (const relId of rels) {
      if (relId === item.data.archiveId) {
        errors.push(`${relPath}: relatedIds cannot self-reference "${relId}"`);
        continue;
      }
      if (isFixture) {
        if (!publicArchiveIds.has(relId)) {
          errors.push(`${relPath}: broken or non-public relatedId "${relId}"`);
        }
      } else {
        if (publicFixtureIds.has(relId)) {
          errors.push(`${relPath}: production entry cannot reference dev fixture "${relId}"`);
        } else if (!publicProductionIds.has(relId)) {
          errors.push(`${relPath}: broken or non-public relatedId "${relId}"`);
        }
      }
    }
  }

  return {
    errors,
    entries,
    publicArchiveIds,
    publicProductionIds,
    publicFixtureIds,
    noteHashKeys,
  };
}

export function validateLabAndCompatRegistries({ labTools = [], compatAccessions = [], preservedServices = [] }) {
  const errors = [];
  const seenLabIds = new Set();
  const seenLabSlugs = new Set();

  for (const tool of labTools) {
    if (!/^L-\d{4,}$/.test(tool.archiveId)) {
      errors.push(`site registry: invalid lab accession ID "${tool.archiveId}"`);
    } else if (seenLabIds.has(tool.archiveId)) {
      errors.push(`site registry: duplicate lab accession ID "${tool.archiveId}"`);
    } else {
      seenLabIds.add(tool.archiveId);
    }

    if (seenLabSlugs.has(tool.slug)) {
      errors.push(`site registry: duplicate lab slug "${tool.slug}"`);
    } else {
      seenLabSlugs.add(tool.slug);
    }

    if (tool.slug === 'typeofpsnlty' || tool.archiveId === 'L-0007') {
      errors.push(`site registry: LAB_TOOLS must not expose L-0007 / typeofpsnlty in public Lab UI`);
    }

    if (tool.launchHref && !isSafeUrl(tool.launchHref)) {
      errors.push(`site registry: unsafe launchHref on ${tool.archiveId}: "${tool.launchHref}"`);
    }
    if (tool.repoUrl && !isSafeHttpUrl(tool.repoUrl)) {
      errors.push(`site registry: unsafe repoUrl on ${tool.archiveId}: "${tool.repoUrl}"`);
    }
  }

  for (const compat of compatAccessions) {
    if (!/^L-\d{4,}$/.test(compat.archiveId)) {
      errors.push(`site registry: invalid compatibility accession ID "${compat.archiveId}"`);
    } else if (seenLabIds.has(compat.archiveId)) {
      errors.push(`site registry: duplicate compatibility accession ID "${compat.archiveId}"`);
    } else {
      seenLabIds.add(compat.archiveId);
    }
    if (seenLabSlugs.has(compat.slug)) {
      errors.push(`site registry: duplicate compatibility slug "${compat.slug}"`);
    } else {
      seenLabSlugs.add(compat.slug);
    }
    if (compat.visibility !== 'unpublished') {
      errors.push(`site registry: compatibility accession ${compat.archiveId} must keep visibility "unpublished"`);
    }
  }

  const slugByPermanentId = new Map([
    ...labTools.map((t) => [t.archiveId, t.slug]),
    ...compatAccessions.map((c) => [c.archiveId, c.slug]),
  ]);

  for (const [permId, expectedSlug] of PERMANENT_LAB_IDENTITIES.entries()) {
    if (slugByPermanentId.get(permId) !== expectedSlug) {
      errors.push(
        `site registry: permanent accession ID ${permId} must remain assigned to "${expectedSlug}" (got "${slugByPermanentId.get(permId) ?? 'missing'}")`
      );
    }
  }

  const compatById = new Map(compatAccessions.map((c) => [c.archiveId, c.slug]));
  if (compatById.get('L-0007') !== 'typeofpsnlty') {
    errors.push('site registry: L-0007 must remain permanently assigned to typeofpsnlty in COMPATIBILITY_ACCESSIONS');
  }

  for (const svc of preservedServices) {
    if (!isSafeUrl(svc.route)) {
      errors.push(`site registry: unsafe service route "${svc.route}"`);
    }
    if (/typeofpsnlty/.test(svc.route) || /typeofpsnlty/.test(svc.title)) {
      errors.push(`site registry: private compatibility route "${svc.route}" must not be published in PRESERVED_SERVICES`);
    }
  }

  return { errors };
}

export function validateEditorialConfig({ config, publicProductionIds, publicFixtureIds, brandZhSubtitle }) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { errors: ['editorial config must be an object'] };
  }

  if (!['pending-owner-input', 'dev-fixture', 'approved'].includes(config.approvalStatus)) {
    errors.push(`editorial config: invalid approvalStatus "${config.approvalStatus}"`);
  }

  const hasForewordBody =
    Boolean(config.foreword?.body?.trim()) ||
    (Array.isArray(config.foreword?.paragraphs) &&
      config.foreword.paragraphs.length > 0 &&
      config.foreword.paragraphs.every((p) => typeof p === 'string' && p.trim().length > 0));

  if (!config.foreword?.heading?.trim() || !hasForewordBody) {
    errors.push('editorial config: foreword heading and paragraphs/body must be non-empty');
  } else if (brandZhSubtitle && config.foreword.heading.trim() === brandZhSubtitle.trim()) {
    errors.push(`editorial config: foreword.heading "${config.foreword.heading}" must not duplicate masthead subtitle "${brandZhSubtitle}"`);
  }

  for (const nowItem of config.now?.items || []) {
    if (typeof nowItem === 'string') {
      if (!nowItem.trim()) errors.push('editorial config: now item string must be non-empty');
    } else if (!nowItem || typeof nowItem !== 'object' || !nowItem.title?.trim() || !nowItem.description?.trim()) {
      errors.push('editorial config: structured now item must include non-empty title and description');
    }
  }

  if (config.approvalStatus === 'approved') {
    if (config.author !== undefined && (typeof config.author !== 'string' || !config.author.trim())) {
      errors.push('editorial config: approved author must be a non-empty string when supplied');
    }
    if (!config.releaseId?.trim() || !isValidIsoDate(config.approvalDate)) {
      errors.push('editorial config: approved config must declare releaseId and valid ISO approvalDate');
    }
  }

  for (const contact of config.publicContacts || []) {
    if (!contact.label?.trim() || !contact.value?.trim()) {
      errors.push('editorial config: public contact must include label and value');
    }
    if (!isSafeContactHref(contact.href)) {
      errors.push(`editorial config: unsafe public contact href "${contact.href}"`);
    }
  }

  if (config.approvalStatus === 'pending-owner-input') {
    if (config.personalIntro !== null) {
      errors.push('editorial config: pending-owner-input must keep personalIntro === null');
    }
    if (config.now?.updatedAt !== null || (config.now?.items?.length ?? 0) > 0) {
      errors.push('editorial config: pending-owner-input must keep now empty and updatedAt === null');
    }
    if ((config.publicContacts?.length ?? 0) > 0) {
      errors.push('editorial config: pending-owner-input must keep publicContacts empty');
    }
    if ((config.featuredIds?.length ?? 0) > 0) {
      errors.push('editorial config: pending-owner-input must keep featuredIds empty');
    }
  } else if (config.approvalStatus === 'approved') {
    if ((config.now?.items?.length ?? 0) > 0 && !isValidIsoDate(config.now.updatedAt)) {
      errors.push('editorial config: approved now.items requires a valid ISO 8601 now.updatedAt date');
    }
    for (const id of config.featuredIds || []) {
      if (publicFixtureIds.has(id)) {
        errors.push(`editorial config: approved featuredIds cannot include dev fixture "${id}"`);
      } else if (!publicProductionIds.has(id)) {
        errors.push(`editorial config: approved featuredIds references invalid or non-public archiveId "${id}"`);
      }
    }
  } else if (config.approvalStatus === 'dev-fixture') {
    if ((config.now?.items?.length ?? 0) > 0 && !isValidIsoDate(config.now.updatedAt)) {
      errors.push('editorial config: dev-fixture now.items requires a valid ISO 8601 now.updatedAt date');
    }
    const allFixtureAllowed = new Set([...publicProductionIds, ...publicFixtureIds]);
    for (const id of config.featuredIds || []) {
      if (!allFixtureAllowed.has(id)) {
        errors.push(`editorial config: dev-fixture featuredIds references missing or draft archiveId "${id}"`);
      }
    }
  }

  return { errors };
}
