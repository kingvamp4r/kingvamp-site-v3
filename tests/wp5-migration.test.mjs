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

describe('WP5 Hardened Legacy Tool Migration Utility (Closeout)', () => {
  it('requires explicit tool selection and rejects non-static-eligible tools from LEGACY_TOOL_INVENTORY', () => {
    const srcRoot = createSyntheticLegacySource();
    const destRoot = path.join(makeTempDir('kv-wp5-dst-'), 'staging');

    const noTool = stageLegacyTools({ 'source-root': srcRoot, 'dest-root': destRoot });
    assert.ok(noTool.errors.some((e) => e.includes('Explicit tool selection is required')));

    const ineligible = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['kv-workspace', 'cumcm-workflow', 'typeofpsnlty', 'kingvamp-site-mcp'],
    });
    assert.ok(ineligible.errors.some((e) => e.includes('kv-workspace') && e.includes('browser extension')));
    assert.ok(ineligible.errors.some((e) => e.includes('cumcm-workflow') && e.includes('repository-link-only')));
    assert.ok(ineligible.errors.some((e) => e.includes('typeofpsnlty') && e.includes('L-0007')));
    assert.ok(ineligible.errors.some((e) => e.includes('kingvamp-site-mcp') && e.includes('L-0008')));
  });

  it('rejects source/destination overlap, ancestor symlinks, and unexpected executable/unreviewed files', () => {
    const srcRoot = createSyntheticLegacySource();

    // Source/destination overlap rejected
    const overlap = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': path.join(srcRoot, 'nested-dst'),
      tools: ['resume-builder'],
    });
    assert.ok(overlap.errors.some((e) => e.includes('overlap rejected')));

    // Symlink destination parent rejected
    const realParent = makeTempDir('kv-real-parent-');
    const symParent = path.join(makeTempDir('kv-sym-wrap-'), 'linked-parent');
    fs.symlinkSync(realParent, symParent);
    const symDest = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': path.join(symParent, 'staging'),
      tools: ['resume-builder'],
    });
    assert.ok(symDest.errors.some((e) => e.includes('Unsafe destination parent symlink rejected')));

    // Unexpected executable & unreviewed extension rejected
    fs.writeFileSync(path.join(srcRoot, 'resume-builder', 'deploy.sh'), '#!/bin/sh\nwhoami', 'utf8');
    fs.writeFileSync(path.join(srcRoot, 'poem-index', 'data.weird'), 'opaque', 'utf8');
    const badFiles = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': path.join(makeTempDir('kv-wp5-dst2-'), 'staging'),
      tools: ['resume-builder', 'poem-index'],
    });
    assert.ok(badFiles.errors.some((e) => e.includes('Unexpected executable/backend file rejected')));
    assert.ok(badFiles.errors.some((e) => e.includes('Unreviewed file type')));
  });

  it('enforces reviewed-manifest check when targeting public/tools/ and supports safe dry-run & exclusive write', () => {
    const srcRoot = createSyntheticLegacySource();
    const destRoot = path.join(makeTempDir('kv-wp5-dst3-'), 'staging');

    // Dry-run succeeds on explicit clean tool
    const dry = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': destRoot,
      tools: ['resume-builder'],
    });
    assert.equal(dry.mode, 'dry-run');
    assert.deepEqual(dry.errors, []);
    assert.equal(dry.files.length, 1);
    assert.equal(fs.existsSync(destRoot), false);

    // Targeting public/tools/ without --reviewed-manifest fails
    const fakeRepo = makeTempDir('kv-fake-repo-');
    const pubToolsDest = path.join(fakeRepo, 'public', 'tools');
    const missingManifest = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': pubToolsDest,
      tools: ['resume-builder'],
      write: true,
      'authorize-write': true,
    });
    assert.ok(missingManifest.errors.some((e) => e.includes('--reviewed-manifest')));
    assert.equal(fs.existsSync(pubToolsDest), false);

    // With matching reviewed manifest succeeds exclusively and refuses second overwrite
    const manifestPath = path.join(makeTempDir('kv-manifest-'), 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify({ files: dry.files }), 'utf8');

    const promoted = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': pubToolsDest,
      tools: ['resume-builder'],
      'reviewed-manifest': manifestPath,
      write: true,
      'authorize-write': true,
    });
    assert.equal(promoted.mode, 'write');
    assert.deepEqual(promoted.errors, []);

    const stagedFile = path.join(pubToolsDest, 'resume-builder', 'index.html');
    const hash = crypto.createHash('sha256').update(fs.readFileSync(stagedFile)).digest('hex');
    assert.equal(hash, dry.files[0].sha256);

    const retry = stageLegacyTools({
      'source-root': srcRoot,
      'dest-root': pubToolsDest,
      tools: ['resume-builder'],
      'reviewed-manifest': manifestPath,
      write: true,
      'authorize-write': true,
    });
    assert.ok(retry.errors.some((e) => e.includes('refusing overwrite')));
  });
});
