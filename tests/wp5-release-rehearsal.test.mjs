import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

const tempDirs = [];

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function sha256Tree(dir) {
  const out = new Map();
  function walk(curr) {
    for (const entry of fs.readdirSync(curr, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        out.set(path.relative(dir, full), hash);
      }
    }
  }
  walk(dir);
  return out;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('WP5 Disposable Deployment & Rollback Rehearsal', () => {
  it('stages versioned releases, switches atomically via temp symlink, and rolls back bit-for-bit on failure', () => {
    const hostRoot = makeTempDir('kv-wp5-rehearsal-');
    const releasesDir = path.join(hostRoot, 'releases');
    const rel1Dir = path.join(releasesDir, 'rel-001');
    const rel2Dir = path.join(releasesDir, 'rel-002');
    const backupDir = path.join(hostRoot, 'backups', 'pre-rel-002');
    const currentLink = path.join(hostRoot, 'current');

    fs.mkdirSync(rel1Dir, { recursive: true });
    fs.mkdirSync(rel2Dir, { recursive: true });
    fs.mkdirSync(backupDir, { recursive: true });

    // Create synthetic release 1 & release 2 artifacts
    fs.writeFileSync(path.join(rel1Dir, 'index.html'), '<h1>Release 1</h1>', 'utf8');
    fs.writeFileSync(path.join(rel1Dir, '404.html'), '<h1>404 v1</h1>', 'utf8');
    fs.writeFileSync(path.join(rel2Dir, 'index.html'), '<h1>Release 2</h1>', 'utf8');
    fs.writeFileSync(path.join(rel2Dir, '404.html'), '<h1>404 v2</h1>', 'utf8');

    const rel1Checksums = sha256Tree(rel1Dir);
    const rel2Checksums = sha256Tree(rel2Dir);
    assert.notEqual(rel1Checksums.get('index.html'), rel2Checksums.get('index.html'));

    // Activate rel-001 via temp symlink + rename
    const tmpSym1 = path.join(hostRoot, `.current.tmp.${process.pid}.1`);
    fs.symlinkSync(rel1Dir, tmpSym1);
    fs.renameSync(tmpSym1, currentLink);
    assert.equal(fs.realpathSync(currentLink), fs.realpathSync(rel1Dir));

    // Backup rel-001 before switching to rel-002
    fs.cpSync(fs.realpathSync(currentLink), backupDir, { recursive: true });
    assert.deepEqual(sha256Tree(backupDir), rel1Checksums);

    // Switch to rel-002
    const tmpSym2 = path.join(hostRoot, `.current.tmp.${process.pid}.2`);
    fs.symlinkSync(rel2Dir, tmpSym2);
    fs.renameSync(tmpSym2, currentLink);
    assert.equal(fs.realpathSync(currentLink), fs.realpathSync(rel2Dir));
    assert.deepEqual(sha256Tree(fs.realpathSync(currentLink)), rel2Checksums);

    // Rollback to rel-001 upon simulated smoke failure
    const tmpRollback = path.join(hostRoot, `.current.tmp.${process.pid}.rb`);
    fs.symlinkSync(rel1Dir, tmpRollback);
    fs.renameSync(tmpRollback, currentLink);

    assert.equal(fs.realpathSync(currentLink), fs.realpathSync(rel1Dir));
    assert.deepEqual(sha256Tree(fs.realpathSync(currentLink)), rel1Checksums);
  });
});
