import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST = path.join(process.cwd(), 'dist');

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function measureFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const gz = zlib.gzipSync(buf);
  return { raw: buf.length, gz: gz.length };
}

const files = walk(DIST);
const homeHtml = measureFile(path.join(DIST, 'index.html'));
const cssFiles = files.filter((f) => f.endsWith('.css'));
const jsFiles = files.filter((f) => f.endsWith('.js'));
const fontFiles = files.filter((f) => /\.(woff2?|ttf|otf)$/i.test(f));

const cssTotal = cssFiles.reduce((acc, f) => {
  const m = measureFile(f);
  return { raw: acc.raw + m.raw, gz: acc.gz + m.gz };
}, { raw: 0, gz: 0 });

const jsTotal = jsFiles.reduce((acc, f) => {
  const m = measureFile(f);
  return { raw: acc.raw + m.raw, gz: acc.gz + m.gz };
}, { raw: 0, gz: 0 });

const fontTotal = fontFiles.reduce((acc, f) => acc + fs.statSync(f).size, 0);
const woff2Total = fontFiles
  .filter((f) => f.endsWith('.woff2'))
  .reduce((acc, f) => acc + fs.statSync(f).size, 0);

const initialHomepageGzBytes = homeHtml.gz + cssTotal.gz + jsTotal.gz;
const budgetLimitBytes = 150 * 1024;

const report = {
  homepageHtml: homeHtml,
  cssFiles: cssFiles.map((f) => ({ file: path.relative(DIST, f), ...measureFile(f) })),
  jsFiles: jsFiles.map((f) => ({ file: path.relative(DIST, f), ...measureFile(f) })),
  initialHomepageCompressedBytes: initialHomepageGzBytes,
  initialHomepageCompressedKiB: Number((initialHomepageGzBytes / 1024).toFixed(2)),
  budgetLimitKiB: 150,
  budgetPassed: initialHomepageGzBytes <= budgetLimitBytes,
  katexFontsCount: fontFiles.length,
  katexFontsTotalBytes: fontTotal,
  katexWoff2OnlyBytes: woff2Total,
};

console.log(JSON.stringify(report, null, 2));
if (!report.budgetPassed) {
  console.error(`Homepage compressed HTML+CSS+JS (${report.initialHomepageCompressedKiB} KiB) exceeded 150 KiB budget!`);
  process.exit(1);
}
