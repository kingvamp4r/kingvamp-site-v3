import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SENSITIVE_PATTERNS } from '../src/lib/archive-contracts.mjs';

/**
 * Reconciled strictly with docs/wp5/LEGACY_TOOL_INVENTORY.md:
 * Only pure static migration candidates are eligible.
 */
export const ALLOWLISTED_STATIC_TOOLS = [
  'resume-builder',
  'poem-index',
  'hitman-wiki',
];

export const OPTIONAL_EXIF_TOOL = 'exif-editor';

export const NON_MIGRATABLE_REGISTRY = new Map([
  ['kv-workspace', 'L-0002 browser extension — excluded from automatic web static migration'],
  ['cumcm-workflow', 'L-0005 repository-link-only — linked to public GitHub repo rather than copied statically'],
  ['typeofpsnlty', 'L-0007 preserve-only compatibility boundary — forbidden from public static staging'],
  ['L-0007', 'L-0007 preserve-only compatibility boundary — forbidden from public static staging'],
  ['kingvamp-site-mcp', 'L-0008 preserve-only local MCP record — no public web static endpoint'],
  ['L-0008', 'L-0008 preserve-only local MCP record — no public web static endpoint'],
]);

const EXCLUDED_DIR_NAMES = new Set(['.git', 'node_modules', 'service', 'backups', 'backup', '__pycache__']);
const EXCLUDED_FILE_PATTERNS = [
  /^\.env(\.|$)/i,
  /\.(key|pem|p12|pfx|crt|sqlite|sqlite3|db|bak|orig|tmp|swp|log)$/i,
  /^(config|secrets?)\.(json|ya?ml|toml|ini|conf)$/i,
  /^id_(rsa|ed25519|ecdsa)/i,
];

const ALLOWED_STATIC_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.json',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.woff2',
  '.woff',
  '.ttf',
  '.txt',
  '.md',
  '.pdf',
]);

const UNEXPECTED_EXECUTABLE_OR_BACKEND_EXTENSIONS = new Set([
  '.sh',
  '.bash',
  '.zsh',
  '.py',
  '.rb',
  '.php',
  '.pl',
  '.cgi',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.jar',
  '.war',
  '.ts',
  '.tsx',
  '.astro',
]);

const TEXT_EXTS = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.md', '.txt', '.svg']);

function parseArgs(argv) {
  const args = { tools: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (key === 'write' || key === 'authorize-write' || key === 'dry-run' || key === 'with-exif') {
      args[key] = true;
    } else if (key === 'tool' && next && !next.startsWith('--')) {
      args.tools.push(next);
      i += 1;
    } else if (next && !next.startsWith('--')) {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function isExcludedEntry(name, isDirectory) {
  if (isDirectory && EXCLUDED_DIR_NAMES.has(name)) return true;
  if (!isDirectory && EXCLUDED_FILE_PATTERNS.some((re) => re.test(name))) return true;
  return false;
}

function assertNoSymlinkSegments(rootBound, targetPath, label, errors) {
  const resolvedBound = path.resolve(rootBound);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget !== resolvedBound && !resolvedTarget.startsWith(resolvedBound + path.sep)) {
    errors.push(`${label}: path "${resolvedTarget}" escapes "${resolvedBound}"`);
    return false;
  }
  if (fs.existsSync(resolvedBound) && fs.lstatSync(resolvedBound).isSymbolicLink()) {
    errors.push(`${label}: directory itself cannot be a symlink (${resolvedBound})`);
    return false;
  }
  const rel = path.relative(resolvedBound, resolvedTarget);
  if (!rel) return true;
  let cursor = resolvedBound;
  for (const seg of rel.split(path.sep)) {
    cursor = path.join(cursor, seg);
    if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) {
      errors.push(`${label}: path segment cannot be a symlink (${cursor})`);
      return false;
    }
  }
  return true;
}

function resolveExistingAncestor(targetPath) {
  let cursor = path.resolve(targetPath);
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  return cursor;
}

function checkRootOverlap(sourceRoot, destRoot, errors) {
  const srcReal = fs.realpathSync(sourceRoot);
  const destAncestor = resolveExistingAncestor(destRoot);
  const destAncestorReal = fs.realpathSync(destAncestor);
  const destTail = path.relative(destAncestor, path.resolve(destRoot));
  const destEffectiveReal = destTail ? path.resolve(destAncestorReal, destTail) : destAncestorReal;

  if (
    srcReal === destEffectiveReal ||
    destEffectiveReal.startsWith(srcReal + path.sep) ||
    srcReal.startsWith(destEffectiveReal + path.sep)
  ) {
    errors.push(
      `Source/destination overlap rejected: "${srcReal}" overlaps "${destEffectiveReal}"`
    );
  }
}

export function stageLegacyTools(options = {}) {
  const errors = [];
  const excluded = [];
  const stagedFiles = [];

  const wantWrite = Boolean(options.write) && !options['dry-run'];
  const authorizedWrite = Boolean(options['authorize-write']);
  if (wantWrite && !authorizedWrite) {
    errors.push('Refusing write mode: both --write and --authorize-write are required.');
  }

  const requestedTools = Array.isArray(options.tools) ? options.tools : [];
  if (requestedTools.length === 0) {
    errors.push('Explicit tool selection is required (--tool <slug>); migrating all tools by default is disabled.');
  }

  const sourceRoot = options['source-root'] ? path.resolve(options['source-root']) : null;
  const destRoot = options['dest-root'] ? path.resolve(options['dest-root']) : null;

  if (!sourceRoot || !fs.existsSync(sourceRoot)) {
    errors.push('Explicit existing --source-root <dir> is required (live remote hosts are forbidden without authorization).');
  } else if (fs.lstatSync(sourceRoot).isSymbolicLink() || !fs.statSync(sourceRoot).isDirectory()) {
    errors.push(`Invalid --source-root (must be a real directory, not symlink): ${sourceRoot}`);
  }

  if (!destRoot) {
    errors.push('Explicit isolated --dest-root <dir> is required.');
  } else {
    const destParent = path.dirname(destRoot);
    if (fs.existsSync(destRoot) && fs.lstatSync(destRoot).isSymbolicLink()) {
      errors.push(`Unsafe destination symlink rejected: ${destRoot}`);
    } else if (fs.existsSync(destParent) && fs.lstatSync(destParent).isSymbolicLink()) {
      errors.push(`Unsafe destination parent symlink rejected: ${destParent}`);
    }
  }

  if (sourceRoot && fs.existsSync(sourceRoot) && destRoot) {
    checkRootOverlap(sourceRoot, destRoot, errors);
  }

  // Require reviewed manifest when targeting public/tools
  const targetingPublicTools =
    destRoot && path.resolve(destRoot).endsWith(`${path.sep}public${path.sep}tools`);
  let reviewedManifestMap = null;
  if (targetingPublicTools) {
    const manifestPath = options['reviewed-manifest'] ? path.resolve(options['reviewed-manifest']) : null;
    if (!manifestPath || !fs.existsSync(manifestPath)) {
      errors.push('Staging into public/tools/ requires --reviewed-manifest <manifest.json> approval.');
    } else {
      try {
        const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const list = Array.isArray(parsed.files) ? parsed.files : [];
        reviewedManifestMap = new Map(list.map((f) => [f.relativePath, f.sha256]));
      } catch (err) {
        errors.push(`Invalid --reviewed-manifest JSON: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  const allowedSet = new Set(ALLOWLISTED_STATIC_TOOLS);
  if (options['with-exif']) allowedSet.add(OPTIONAL_EXIF_TOOL);

  for (const tool of requestedTools) {
    if (NON_MIGRATABLE_REGISTRY.has(tool)) {
      errors.push(`Tool "${tool}" is ineligible (${NON_MIGRATABLE_REGISTRY.get(tool)}).`);
    } else if (!/^[a-z0-9-]+$/.test(tool) || !allowedSet.has(tool)) {
      errors.push(`Tool "${tool}" is not in the eligible WP5 static allowlist (${Array.from(allowedSet).join(', ')}).`);
    }
  }

  if (errors.length > 0) {
    return {
      mode: wantWrite ? 'write' : 'dry-run',
      sourceRoot,
      destRoot,
      tools: requestedTools,
      files: [],
      excluded,
      errors,
    };
  }

  const tempStageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-wp5-stage-'));
  const createdToolDirs = [];
  try {
    const sourceReal = fs.realpathSync(sourceRoot);

    for (const tool of requestedTools) {
      const toolSrc = path.join(sourceRoot, tool);
      const toolDest = path.join(destRoot, tool);

      if (!fs.existsSync(toolSrc)) {
        errors.push(`Allowlisted source tool directory missing: ${toolSrc}`);
        continue;
      }

      assertNoSymlinkSegments(sourceRoot, toolSrc, `source (${tool})`, errors);
      assertNoSymlinkSegments(destRoot, toolDest, `destination (${tool})`, errors);

      if (fs.existsSync(toolDest)) {
        errors.push(`Destination already exists (refusing overwrite or delete): ${toolDest}`);
        continue;
      }

      const tempToolDir = path.join(tempStageDir, tool);
      fs.mkdirSync(tempToolDir, { recursive: true });

      function walkAndStage(currSrc, currTemp) {
        const entries = fs.readdirSync(currSrc, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          const fullSrc = path.join(currSrc, entry.name);
          const relFromTool = path.relative(toolSrc, fullSrc);

          if (entry.isSymbolicLink()) {
            errors.push(`Symlink rejected in source tree: ${tool}/${relFromTool}`);
            continue;
          }

          if (isExcludedEntry(entry.name, entry.isDirectory())) {
            excluded.push(`${tool}/${relFromTool}`);
            continue;
          }

          const resolvedReal = fs.realpathSync(fullSrc);
          if (!resolvedReal.startsWith(sourceReal + path.sep)) {
            errors.push(`Canonical path escape rejected: ${tool}/${relFromTool}`);
            continue;
          }

          if (entry.isDirectory()) {
            fs.mkdirSync(path.join(currTemp, entry.name), { recursive: true });
            walkAndStage(fullSrc, path.join(currTemp, entry.name));
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (UNEXPECTED_EXECUTABLE_OR_BACKEND_EXTENSIONS.has(ext)) {
              errors.push(`Unexpected executable/backend file rejected: ${tool}/${relFromTool}`);
              continue;
            }
            if (!ALLOWED_STATIC_EXTENSIONS.has(ext)) {
              errors.push(`Unreviewed file type "${ext || '(none)'}" rejected: ${tool}/${relFromTool}`);
              continue;
            }
            if (TEXT_EXTS.has(ext)) {
              const text = fs.readFileSync(fullSrc, 'utf8');
              for (const pat of SENSITIVE_PATTERNS) {
                if (pat.test(text)) {
                  errors.push(`Sensitive canary pattern ${pat} detected in ${tool}/${relFromTool}`);
                }
              }
            }
            const destTempFile = path.join(currTemp, entry.name);
            fs.copyFileSync(fullSrc, destTempFile);
            const stat = fs.statSync(destTempFile);
            const digest = sha256File(destTempFile);
            const relWeb = `${tool}/${relFromTool}`;
            if (reviewedManifestMap) {
              const expectedHash = reviewedManifestMap.get(relWeb);
              if (!expectedHash) {
                errors.push(`File missing from reviewed manifest: ${relWeb}`);
              } else if (expectedHash !== digest) {
                errors.push(`Checksum mismatch against reviewed manifest for ${relWeb}`);
              }
            }
            stagedFiles.push({
              tool,
              relativePath: relWeb,
              bytes: stat.size,
              sha256: digest,
            });
          }
        }
      }

      walkAndStage(toolSrc, tempToolDir);
    }

    if (errors.length === 0 && wantWrite && authorizedWrite) {
      fs.mkdirSync(destRoot, { recursive: true });
      try {
        for (const tool of requestedTools) {
          const toolDest = path.join(destRoot, tool);
          fs.mkdirSync(toolDest, { recursive: false });
          createdToolDirs.push(toolDest);
        }
        for (const fileInfo of stagedFiles) {
          const srcTemp = path.join(tempStageDir, fileInfo.relativePath);
          const finalDest = path.join(destRoot, fileInfo.relativePath);
          fs.mkdirSync(path.dirname(finalDest), { recursive: true });
          const fd = fs.openSync(finalDest, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY, 0o644);
          try {
            fs.writeFileSync(fd, fs.readFileSync(srcTemp));
          } finally {
            fs.closeSync(fd);
          }
        }
      } catch (writeErr) {
        for (const dir of createdToolDirs) {
          fs.rmSync(dir, { recursive: true, force: true });
        }
        errors.push(`Atomic staging rollback triggered after write failure: ${writeErr instanceof Error ? writeErr.message : String(writeErr)}`);
      }
    }

    return {
      mode: wantWrite && authorizedWrite && errors.length === 0 ? 'write' : 'dry-run',
      sourceRoot,
      destRoot,
      tools: requestedTools,
      files: stagedFiles,
      excluded,
      errors,
    };
  } finally {
    fs.rmSync(tempStageDir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const result = stageLegacyTools(args);
  console.log(JSON.stringify(result, null, 2));
  if (result.errors.length > 0) process.exit(1);
}
