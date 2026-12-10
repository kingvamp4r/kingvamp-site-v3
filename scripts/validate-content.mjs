import path from 'node:path';
import fs from 'node:fs';
import {
  SENSITIVE_PATTERNS,
  validateArchiveEntries,
  validateEditorialConfig,
  validateLabAndCompatRegistries,
} from '../src/lib/archive-contracts.mjs';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'src', 'content', 'notes');
const PROJECTS_DIR = path.join(ROOT, 'src', 'content', 'projects');
const PUBLIC_DIR = path.join(ROOT, 'public');

const archiveResult = validateArchiveEntries({
  rootDir: ROOT,
  notesDir: NOTES_DIR,
  projectsDir: PROJECTS_DIR,
  publicDir: PUBLIC_DIR,
});

const errors = [...archiveResult.errors];

const siteDataPath = path.join(ROOT, 'src', 'data', 'site.ts');
const siteDataRaw = fs.readFileSync(siteDataPath, 'utf8');
for (const pattern of SENSITIVE_PATTERNS) {
  if (pattern.test(siteDataRaw)) {
    errors.push(`${path.relative(ROOT, siteDataPath)}: matched sensitive pattern ${pattern}`);
  }
}

const siteMod = await import(new URL('../src/data/site.ts', import.meta.url).href);
const registryResult = validateLabAndCompatRegistries({
  labTools: siteMod.LAB_TOOLS || [],
  compatAccessions: siteMod.COMPATIBILITY_ACCESSIONS || [],
  preservedServices: siteMod.PRESERVED_SERVICES || [],
});
errors.push(...registryResult.errors);

const editorialMod = await import(new URL('../src/data/editorial-config.ts', import.meta.url).href);
for (const [name, cfg] of [
  ['APPROVED_ARCHIVE_CONFIG', editorialMod.APPROVED_ARCHIVE_CONFIG],
  ['DEV_FIXTURE_ARCHIVE_CONFIG', editorialMod.DEV_FIXTURE_ARCHIVE_CONFIG],
]) {
  const cfgResult = validateEditorialConfig({
    config: cfg,
    publicProductionIds: archiveResult.publicProductionIds,
    publicFixtureIds: archiveResult.publicFixtureIds,
    brandZhSubtitle: siteMod.BRAND?.zhSubtitle,
  });
  for (const err of cfgResult.errors) {
    errors.push(`${name}: ${err}`);
  }
}

if (errors.length > 0) {
  console.error('Content validation FAILED:');
  for (const err of errors) console.error(` - ${err}`);
  process.exit(1);
}

console.log(
  `Content validation PASSED (${archiveResult.entries.length} content files checked recursively, ${archiveResult.publicProductionIds.size} production public IDs, ${archiveResult.publicFixtureIds.size} fixture public IDs, ${archiveResult.noteHashKeys.size} unique note hash keys).`
);
