import path from 'node:path';
import { validateArchiveEntries } from '../src/lib/archive-contracts.mjs';
import { verifyDistOutput } from '../src/lib/dist-verifier.mjs';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const WITH_FIXTURES = process.env.PUBLIC_INCLUDE_FIXTURES === '1';

const archive = validateArchiveEntries({
  rootDir: ROOT,
  notesDir: path.join(ROOT, 'src', 'content', 'notes'),
  projectsDir: path.join(ROOT, 'src', 'content', 'projects'),
  publicDir: path.join(ROOT, 'public'),
});

const editorialMod = await import(new URL('../src/data/editorial-config.ts', import.meta.url).href);

const result = verifyDistOutput({
  distDir: DIST,
  withFixtures: WITH_FIXTURES,
  entries: archive.entries,
  approvedConfig: editorialMod.APPROVED_ARCHIVE_CONFIG,
});

if (result.errors.length > 0) {
  console.error(`dist verification FAILED (WITH_FIXTURES=${WITH_FIXTURES}):`);
  for (const err of result.errors) console.error(` - ${err}`);
  process.exit(1);
}

console.log(
  `dist verification PASSED (WITH_FIXTURES=${WITH_FIXTURES}, ${result.htmlCount} HTML pages checked, ${result.publicProductionCount} production public entries).`
);
