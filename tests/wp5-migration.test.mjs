import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { stageLegacyTools } from '../scripts/stage-tools.mjs';

const tempDirs = [];

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function createSyntheticLegacySource() {
  const srcRoot = makeTempDir('kv-wp5-src-');
  const tools = ['resume-builder', 'kv-workspace', 'poem-index', 'hitman-wiki', 'cumcm-workflow', 'exif-editor'];
  for (const t of tools) {
    const tDir = path.join(srcRoot, t);
    fs.mkdirSync(tDir, { recursive: true });
    fs.writeFileSync(path.join(tDir, 'index.html'), `<!doctype html><title>${t}</title><h1>${t}</h1>`, 'utf8');
    // Inject secrets, backups, config, and backend dirs that MUST be excluded
    fs.writeFileSync(path.join(tDir, '.env'), 'SECRET_KEY=never-copy', 'utf8');
    fs.writeFileSync(path.join(tDir, 'backup.bak'), 'old-data', 'utf8');
    fs.writeFileSync(path.join(tDir, 'config.json'), '{"internal":true}', 'utf8');
    fs.mkdirSync(path.join(tDir, 'service'), { recursive: true });
    fs.writeFileSync(path.join(tDir, 'service', 'server.py'), 'print("backend")', 'utf8');
  }
  return srcRoot;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('WP5 Hardened Legacy Tool Migration Utility', () => {
  it('defaults to dry-run, excludes secrets/backups/backend dirs, and computes SHA-256 manifest without touching destRoot', () => {
    const srcRoot = createSyntheticLegacySource();
    const destRoot = path.join(makeTempDir('kv-wp5-dst-'), 'staging');

    const res = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      'with-exif': true,
    });

    assert.equal(res.mode, 'dry-run');
    assert.deepEqual(res.errors, []);
    assert.equal(res.files.length, 6);
    assert.ok(res.excluded.includes('resume-builder/.env'));
    assert.ok(res.excluded.includes('resume-builder/backup.bak'));
    assert.ok(res.excluded.includes('resume-builder/config.json'));
    assert.ok(res.excluded.includes('exif-editor/service'));
    assert.ok(res.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256)));
    assert.equal(fs.existsSync(destRoot), false);
  });

  it('rejects typeofpsnlty (L-0007), kingvamp-site-mcp (L-0008), unlisted tools, symlinks, and sensitive content canaries', () => {
    const srcRoot = createSyntheticLegacySource();
    const destRoot = path.join(makeTempDir('kv-wp5-dst-'), 'staging');

    const badTool = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['typeofpsnlty', '../etc', 'kingvamp-site-mcp'],
    });
    assert.ok(badTool.errors.some((e) => e.includes('typeofpsnlty')));
    assert.ok(badTool.errors.some((e) => e.includes('../etc')));
    assert.ok(badTool.errors.some((e) => e.includes('kingvamp-site-mcp')));

    // Symlink inside source tree
    const secretOutside = path.join(makeTempDir('kv-outside-'), 'secret.txt');
    fs.writeFileSync(secretOutside, 'secret', 'utf8');
    fs.symlinkSync(secretOutside, path.join(srcRoot, 'resume-builder', 'leak.txt'));

    // Sensitive canary inside HTML
    fs.writeFileSync(path.join(srcRoot, 'poem-index', 'bad.html'), '<p>Host: wyse3040</p>', 'utf8');

    const blocked = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['resume-builder', 'poem-index'],
    });
    assert.ok(blocked.errors.some((e) => e.includes('Symlink rejected')));
    assert.ok(blocked.errors.some((e) => e.includes('Sensitive canary pattern')));
  });

  it('refuses write without --authorize-write and enforces exclusive non-overwrite write when authorized', () => {
    const srcRoot = createSyntheticLegacySource();
    const destRoot = path.join(makeTempDir('kv-wp5-dst-'), 'staging');

    const denied = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['resume-builder'],
      write: true,
    });
    assert.ok(denied.errors.some((e) => e.includes('--authorize-write')));
    assert.equal(fs.existsSync(destRoot), false);

    const authorized = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['resume-builder'],
      write: true,
      'authorize-write': true,
    });
    assert.equal(authorized.mode, 'write');
    assert.deepEqual(authorized.errors, []);

    const stagedIndex = path.join(destRoot, 'resume-builder', 'index.html');
    assert.equal(fs.existsSync(stagedIndex), true);
    const actualHash = crypto.createHash('sha256').update(fs.readFileSync(stagedIndex)).digest('hex');
    assert.equal(actualHash, authorized.files[0].sha256);
    assert.equal(fs.existsSync(path.join(destRoot, 'resume-builder', '.env')), false);
    assert.equal(fs.existsSync(path.join(destRoot, 'resume-builder', 'service')), false);

    // Running write again against existing target refuses overwrite
    const overwriteAttempt = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['resume-builder'],
      write: true,
      'authorize-write': true,
    });
    assert.ok(overwriteAttempt.errors.some((e) => e.includes('refusing overwrite')));
  });
});
