import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.cwd(), 'dist');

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
      fileCount: files.length,
      totalBytes,
      files,
    },
    null,
    2
  )
);
