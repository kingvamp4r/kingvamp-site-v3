import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALLOWED_IMAGE_EXTENSIONS,
  FIXTURE_ID_MIN,
  PERMANENT_LAB_IDENTITIES,
  SENSITIVE_PATTERNS,
  isSafePublicAssetPath,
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
  if (
    ext === '.webp' &&
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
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

function copyTreeFiltered(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  if (!fs.existsSync(srcDir)) return;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const srcFull = path.join(srcDir, entry.name);
    const dstFull = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeFiltered(srcFull, dstFull);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcFull, dstFull);
    }
  }
}

function assertSafeDestinationContainment({ rootBound, targetPath, label, errors }) {
  const resolvedBound = path.resolve(rootBound);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedBound + path.sep)) {
    errors.push(`${label}: destination "${resolvedTarget}" escapes base directory "${resolvedBound}"`);
    return false;
  }

  // Walk existing ancestors between resolvedBound and resolvedTarget for symlinks
  const rel = path.relative(resolvedBound, resolvedTarget);
  const segments = rel.split(path.sep);
  let cursor = resolvedBound;
  if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) {
    errors.push(`${label}: base directory itself cannot be a symlink (${cursor})`);
    return false;
  }
  for (const seg of segments) {
    cursor = path.join(cursor, seg);
    if (fs.existsSync(cursor)) {
      const lstat = fs.lstatSync(cursor);
      if (lstat.isSymbolicLink()) {
        errors.push(`${label}: destination ancestor/target cannot be a symlink (${cursor})`);
        return false;
      }
    }
  }

  if (fs.existsSync(resolvedBound)) {
    const realBound = fs.realpathSync(resolvedBound);
    const parentDir = path.dirname(resolvedTarget);
    if (fs.existsSync(parentDir)) {
      const realParent = fs.realpathSync(parentDir);
      if (realParent !== realBound && !realParent.startsWith(realBound + path.sep)) {
        errors.push(`${label}: realpath of destination parent escapes "${realBound}"`);
        return false;
      }
    }
  }

  return true;
}

function writeExclusiveFile(destPath, sourcePath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const data = fs.readFileSync(sourcePath);
  const fd = fs.openSync(destPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY, 0o644);
  try {
    fs.writeFileSync(fd, data);
  } finally {
    fs.closeSync(fd);
  }
}

function validateSourceFile(sourceFile, errors) {
  if (!fs.existsSync(sourceFile)) {
    errors.push(`Source file not found: ${sourceFile}`);
    return false;
  }
  const lstat = fs.lstatSync(sourceFile);
  if (lstat.isSymbolicLink()) {
    errors.push(`Source file cannot be a symbolic link: ${sourceFile}`);
    return false;
  }
  if (!lstat.isFile()) {
    errors.push(`Source path is not a regular file: ${sourceFile}`);
    return false;
  }
  return true;
}

export function runImportDryRun(options, { rootDir = ROOT } = {}) {
  const notesDir = path.join(rootDir, 'src', 'content', 'notes');
  const projectsDir = path.join(rootDir, 'src', 'content', 'projects');
  const publicDir = path.join(rootDir, 'public');
  const writeMode = Boolean(options.write) && !options['dry-run'];

  const baseline = validateArchiveEntries({ rootDir, notesDir, projectsDir, publicDir });
  const baselineErrors = baseline.errors.map((e) => `baseline repository error: ${e}`);

  if (options.asset) {
    const srcPath = path.resolve(options.asset);
    const errors = [...baselineErrors];
    const sourceOk = validateSourceFile(srcPath, errors);

    const rawTarget = String(options.target || '');
    const normalizedWebPath = rawTarget.startsWith('/') ? rawTarget : `/${rawTarget}`;
    const allowedExts = [...ALLOWED_IMAGE_EXTENSIONS, '.pdf'];
    if (!rawTarget || !isSafePublicAssetPath(normalizedWebPath, allowedExts)) {
      errors.push(
        `Invalid or unsafe target asset path "${rawTarget}" (must be normalized under public/ with allowed extension: ${allowedExts.join(', ')})`
      );
    }

    const targetRel = normalizedWebPath.slice(1);
    for (const pat of SENSITIVE_PATTERNS) {
      if (pat.test(targetRel) || pat.test(path.basename(srcPath))) {
        errors.push(`Asset filename/target matches sensitive pattern ${pat}`);
      }
    }

    const destPath = path.resolve(publicDir, targetRel);
    assertSafeDestinationContainment({
      rootBound: publicDir,
      targetPath: destPath,
      label: 'asset target',
      errors,
    });

    if (fs.existsSync(destPath)) {
      errors.push(`Destination already exists (refusing overwrite): ${path.relative(rootDir, destPath)}`);
    }

    // Also validate existing entries against merged public/ in shadow workspace
    let dims = null;
    if (sourceOk && errors.length === 0) {
      dims = readPngOrWebpDimensions(srcPath);
      const shadowRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-import-asset-'));
      try {
        copyTreeFiltered(notesDir, path.join(shadowRoot, 'src', 'content', 'notes'));
        copyTreeFiltered(projectsDir, path.join(shadowRoot, 'src', 'content', 'projects'));
        copyTreeFiltered(publicDir, path.join(shadowRoot, 'public'));
        const shadowDest = path.join(shadowRoot, 'public', targetRel);
        fs.mkdirSync(path.dirname(shadowDest), { recursive: true });
        fs.copyFileSync(srcPath, shadowDest);
        const merged = validateArchiveEntries({
          rootDir: shadowRoot,
          notesDir: path.join(shadowRoot, 'src', 'content', 'notes'),
          projectsDir: path.join(shadowRoot, 'src', 'content', 'projects'),
          publicDir: path.join(shadowRoot, 'public'),
        });
        errors.push(...merged.errors);
      } finally {
        fs.rmSync(shadowRoot, { recursive: true, force: true });
      }
    }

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
      writeExclusiveFile(destPath, srcPath);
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

  const errors = [...baselineErrors];
  if (!validateSourceFile(sourceFile, errors)) {
    return {
      mode: writeMode ? 'write' : 'dry-run',
      kind: 'content',
      errors,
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
    errors.push(err instanceof Error ? err.message : String(err));
    return {
      mode: writeMode ? 'write' : 'dry-run',
      kind: 'content',
      errors,
    };
  }

  const { data } = parsed;
  const suggestedNextId = nextProductionAccessionId(baseline.entries, collection);

  if (PERMANENT_LAB_IDENTITIES.has(String(data.archiveId)) || /^L-/i.test(String(data.archiveId || ''))) {
    errors.push(`archiveId "${data.archiveId}" collides with permanently reserved Lab/compatibility ID registry`);
  }
  for (const [, reservedSlug] of PERMANENT_LAB_IDENTITIES.entries()) {
    if (String(data.slug) === reservedSlug) {
      errors.push(`slug "${data.slug}" collides with permanently reserved Lab/compatibility slug`);
    }
  }

  // Build safe relative path inside collection
  const rawSlug = String(data.slug || '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)) {
    errors.push(`Invalid slug "${data.slug}" (must be lowercase kebab-case before destination containment check)`);
  }

  let courseSubdir = '';
  if (collection === 'notes' && data.course !== undefined) {
    if (typeof data.course !== 'string' || !data.course.trim()) {
      errors.push('course must be a non-empty string when supplied');
    } else if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(data.course.trim())) {
      courseSubdir = data.course.trim().toLowerCase();
    }
  }

  const collectionRoot = path.join(rootDir, 'src', 'content', collection);
  const targetRel = courseSubdir ? path.join(courseSubdir, `${rawSlug || 'invalid'}.md`) : `${rawSlug || 'invalid'}.md`;
  const destPath = path.resolve(collectionRoot, targetRel);

  assertSafeDestinationContainment({
    rootBound: collectionRoot,
    targetPath: destPath,
    label: 'content destination',
    errors,
  });

  if (fs.existsSync(destPath)) {
    errors.push(`Destination already exists (refusing overwrite): ${path.relative(rootDir, destPath)}`);
  }

  // Merge candidate into shadow repository and run FULL archive contracts pipeline
  if (path.extname(sourceFile).toLowerCase() === '.md' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)) {
    const shadowRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-import-shadow-'));
    try {
      copyTreeFiltered(notesDir, path.join(shadowRoot, 'src', 'content', 'notes'));
      copyTreeFiltered(projectsDir, path.join(shadowRoot, 'src', 'content', 'projects'));
      copyTreeFiltered(publicDir, path.join(shadowRoot, 'public'));

      const shadowDest = path.join(shadowRoot, 'src', 'content', collection, targetRel);
      fs.mkdirSync(path.dirname(shadowDest), { recursive: true });
      if (!fs.existsSync(shadowDest)) {
        fs.copyFileSync(sourceFile, shadowDest);
      }

      const merged = validateArchiveEntries({
        rootDir: shadowRoot,
        notesDir: path.join(shadowRoot, 'src', 'content', 'notes'),
        projectsDir: path.join(shadowRoot, 'src', 'content', 'projects'),
        publicDir: path.join(shadowRoot, 'public'),
      });
      for (const err of merged.errors) {
        if (!baseline.errors.includes(err)) {
          errors.push(err);
        }
      }
    } finally {
      fs.rmSync(shadowRoot, { recursive: true, force: true });
    }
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
    writeExclusiveFile(destPath, sourceFile);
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
