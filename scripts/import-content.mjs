import fs from 'node:fs';
import path from 'node:path';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_IMAGE_EXTENSIONS,
  FIXTURE_ID_MIN,
  SENSITIVE_PATTERNS,
  isSafeUrl,
  isValidIsoDate,
  parseArchiveNumericId,
  parseFrontmatter,
  validateArchiveEntries,
} from '../src/lib/archive-contracts.mjs';

const ROOT = process.cwd();

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (key === 'write' || key === 'dry-run' || key === 'help') {
      args[key] = true;
    } else if (next && !next.startsWith('--')) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function readPngOrWebpDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png' && buf.length >= 24 && buf.toString('ascii', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (ext === '.webp' && buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width, height };
    }
    if (chunk === 'VP8 ' && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      return {
        width: buf.readUInt16LE(26) & 0x3fff,
        height: buf.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunk === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

function nextProductionAccessionId(entries, collectionName) {
  const prefix = collectionName === 'notes' ? 'N' : 'P';
  let maxProd = 0;
  for (const e of entries) {
    if (e.collectionName !== collectionName) continue;
    const num = parseArchiveNumericId(e.data.archiveId);
    if (num !== null && num < FIXTURE_ID_MIN && num > maxProd) {
      maxProd = num;
    }
  }
  return `${prefix}-${String(maxProd + 1).padStart(4, '0')}`;
}

export function runImportDryRun(options, { rootDir = ROOT } = {}) {
  const notesDir = path.join(rootDir, 'src', 'content', 'notes');
  const projectsDir = path.join(rootDir, 'src', 'content', 'projects');
  const publicDir = path.join(rootDir, 'public');
  const writeMode = Boolean(options.write) && !options['dry-run'];

  const baseline = validateArchiveEntries({ rootDir, notesDir, projectsDir, publicDir });
  const existingIds = new Set(baseline.entries.map((e) => e.data.archiveId));
  const existingSlugs = new Set(
    baseline.entries
      .filter((e) => e.collectionName === options.collection)
      .map((e) => e.data.slug)
  );

  if (options.asset) {
    const srcPath = path.resolve(options.asset);
    const errors = [];
    if (!fs.existsSync(srcPath) || !fs.statSync(srcPath).isFile()) {
      errors.push(`Asset file not found: ${srcPath}`);
    }
    const targetRel = String(options.target || '').replace(/^\/+/, '');
    if (!targetRel || targetRel.includes('..')) {
      errors.push(`Invalid target path under public/: "${options.target}"`);
    }
    const allowedExts = [...ALLOWED_IMAGE_EXTENSIONS, '.pdf'];
    const ext = path.extname(targetRel || srcPath).toLowerCase();
    if (!allowedExts.includes(ext)) {
      errors.push(`Disallowed asset extension "${ext}" (allowed: ${allowedExts.join(', ')})`);
    }
    for (const pat of SENSITIVE_PATTERNS) {
      if (pat.test(targetRel) || pat.test(path.basename(srcPath))) {
        errors.push(`Asset filename/target matches sensitive pattern ${pat}`);
      }
    }
    const destPath = path.resolve(publicDir, targetRel);
    if (destPath.startsWith(path.resolve(publicDir) + path.sep) && fs.existsSync(destPath)) {
      errors.push(`Destination already exists: ${path.relative(rootDir, destPath)}`);
    }

    const dims = errors.length === 0 ? readPngOrWebpDimensions(srcPath) : null;
    const report = {
      mode: writeMode ? 'write' : 'dry-run',
      kind: 'asset',
      source: srcPath,
      proposedDestination: path.relative(rootDir, destPath),
      publicUrl: `/${targetRel}`,
      detectedDimensions: dims,
      privacyReminder: 'Ensure EXIF/GPS/camera serials were stripped prior to import (see docs/AUTHORING_WORKFLOW.md §3).',
      errors,
    };
    if (errors.length === 0 && writeMode) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(srcPath, destPath);
    }
    return report;
  }

  const collection = options.collection;
  const sourceFile = options.file ? path.resolve(options.file) : null;
  if (!collection || !['notes', 'projects'].includes(collection) || !sourceFile) {
    throw new Error(
      'Usage: node scripts/import-content.mjs --collection <notes|projects> --file <path> [--dry-run|--write]\n   or: node scripts/import-content.mjs --asset <path> --target <assets/...> [--dry-run|--write]'
    );
  }

  const errors = [];
  if (!fs.existsSync(sourceFile) || !fs.statSync(sourceFile).isFile()) {
    return {
      mode: writeMode ? 'write' : 'dry-run',
      kind: 'content',
      errors: [`Source file not found: ${sourceFile}`],
    };
  }
  if (path.extname(sourceFile).toLowerCase() !== '.md') {
    errors.push(`Unsupported file extension "${path.extname(sourceFile)}": only .md files are supported`);
  }

  const raw = fs.readFileSync(sourceFile, 'utf8');
  let parsed;
  try {
    parsed = parseFrontmatter(raw, sourceFile);
  } catch (err) {
    return {
      mode: writeMode ? 'write' : 'dry-run',
      kind: 'content',
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }

  const { data } = parsed;
  const expectedPrefix = collection === 'notes' ? /^N-\d{4,}$/ : /^P-\d{4,}$/;
  const suggestedNextId = nextProductionAccessionId(baseline.entries, collection);

  if (!data.archiveId || !expectedPrefix.test(String(data.archiveId))) {
    errors.push(`Invalid archiveId "${data.archiveId}" for ${collection}`);
  } else if (existingIds.has(data.archiveId)) {
    errors.push(`Duplicate archiveId "${data.archiveId}" (next unreserved production ID: ${suggestedNextId})`);
  } else if (!data.fixture && parseArchiveNumericId(data.archiveId) >= FIXTURE_ID_MIN) {
    errors.push(`Production archiveId "${data.archiveId}" cannot use reserved 9000+ fixture band`);
  }

  if (!data.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(data.slug))) {
    errors.push(`Invalid slug "${data.slug}"`);
  } else if (existingSlugs.has(data.slug)) {
    errors.push(`Duplicate slug "${data.slug}" in ${collection}`);
  }

  if (!isValidIsoDate(data.publishedAt)) {
    errors.push(`Invalid publishedAt "${data.publishedAt}" (expected YYYY-MM-DD)`);
  }
  if (data.updatedAt && (!isValidIsoDate(data.updatedAt) || data.updatedAt < data.publishedAt)) {
    errors.push(`Invalid updatedAt "${data.updatedAt}"`);
  }
  if (!ALLOWED_CATEGORIES.has(String(data.category))) {
    errors.push(`Invalid category "${data.category}"`);
  }
  if (data.visibility !== 'public' && data.visibility !== 'draft') {
    errors.push(`Invalid visibility "${data.visibility}"`);
  }

  for (const urlField of ['pdfUrl', 'repoUrl', 'demoUrl']) {
    if (data[urlField] !== undefined && !isSafeUrl(data[urlField])) {
      errors.push(`Unsafe URL in ${urlField}: "${data[urlField]}"`);
    }
  }
  for (const pat of SENSITIVE_PATTERNS) {
    if (pat.test(raw)) {
      errors.push(`Content matches sensitive canary pattern ${pat}`);
    }
  }

  const courseSubdir =
    collection === 'notes' && typeof data.course === 'string' && /^[a-z0-9-]+$/i.test(data.course)
      ? data.course.toLowerCase()
      : '';
  const targetDir = courseSubdir ? path.join(rootDir, 'src', 'content', collection, courseSubdir) : path.join(rootDir, 'src', 'content', collection);
  const destPath = path.join(targetDir, `${data.slug || 'invalid-slug'}.md`);
  if (fs.existsSync(destPath)) {
    errors.push(`Destination file already exists: ${path.relative(rootDir, destPath)}`);
  }

  const report = {
    mode: writeMode ? 'write' : 'dry-run',
    kind: 'content',
    collection,
    source: sourceFile,
    proposedDestination: path.relative(rootDir, destPath),
    archiveId: data.archiveId ?? null,
    suggestedNextProductionId: suggestedNextId,
    visibility: data.visibility ?? 'draft',
    errors,
  };

  if (errors.length === 0 && writeMode) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(sourceFile, destPath);
  }

  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  try {
    const result = runImportDryRun(args);
    console.log(JSON.stringify(result, null, 2));
    if (result.errors.length > 0) process.exit(1);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
