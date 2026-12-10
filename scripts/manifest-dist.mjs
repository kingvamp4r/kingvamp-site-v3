import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.cwd(), 'dist');
const LOCKFILE = path.resolve(process.cwd(), 'package-lock.json');

function getSourceRevision() {
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const status = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
    return {
      commit,
      dirty: status.length > 0,
    };
  } catch {
    return { commit: null, dirty: null };
  }
}

function getLockfileSha256() {
  if (!fs.existsSync(LOCKFILE)) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(LOCKFILE)).digest('hex');
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error('dist/ directory missing. Run build first.');
  process.exit(1);
}

const files = walk(DIST).map((full) => {
  const buf = fs.readFileSync(full);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  return {
    path: path.relative(DIST, full),
    bytes: buf.length,
    sha256,
  };
});

const totalBytes = files.reduce((acc, f) => acc + f.bytes, 0);
console.log(
  JSON.stringify(
    {
      distDir: 'dist/',
      sourceRevision: getSourceRevision(),
      lockfileSha256: getLockfileSha256(),
      nodeVersion: process.version,
      buildTimestamp: new Date().toISOString(),
      fileCount: files.length,
      totalBytes,
      files,
    },
    null,
    2
  )
);
