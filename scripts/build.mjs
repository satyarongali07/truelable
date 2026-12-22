import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const sitepeelDir = path.join(root, 'sitepeel');
const publicDir = path.join(root, 'public');

// 1. Copy styles.css verbatim for homepage (index.html), rewriting only the 2 font URLs.
let css = fs.readFileSync(path.join(sitepeelDir, 'styles.css'), 'utf8');
const fontReplacements = [
  [
    'https://truelabel-flame.vercel.app/_next/static/immutable/media/d8aeca813a9ab546-s.p.08ssgmy_tb90r.woff2',
    './fonts/plus-jakarta-sans.woff2',
  ],
  [
    'https://truelabel-flame.vercel.app/_next/static/immutable/media/6e7755c9813efd51-s.p.002ht2t_o636a.woff2',
    './fonts/anton.woff2',
  ],
];
for (const [from, to] of fontReplacements) {
  assert.ok(css.includes(from), `Missing expected font URL in styles.css: ${from}`);
  css = css.replaceAll(from, to);
}
fs.writeFileSync(path.join(root, 'styles.css'), css, 'utf8');
console.log('Wrote styles.css (homepage CSS, both @font-face URLs localized).');

// 2. Generate app-styles.css from full live CSS bundle for /scan, /p/:code, /dashboard, /rankings/:category.
const appCssSrcPath = path.join(sitepeelDir, 'app-styles-src.css');
assert.ok(fs.existsSync(appCssSrcPath), `Missing ${appCssSrcPath}`);
let appCss = fs.readFileSync(appCssSrcPath, 'utf8');
appCss = appCss.replace(/@font-face\{[^}]*\.\.\/media\/(?!d8aeca813a9ab546|6e7755c9813efd51)[^}]+\}/g, '');
appCss = appCss.replaceAll(
  'url(../media/d8aeca813a9ab546-s.p.08ssgmy_tb90r.woff2)',
  'url(/fonts/plus-jakarta-sans.woff2)'
);
appCss = appCss.replaceAll(
  'url(../media/6e7755c9813efd51-s.p.002ht2t_o636a.woff2)',
  'url(/fonts/anton.woff2)'
);
assert.ok(!appCss.includes('../media/'), 'Unresolved ../media/ font URL remains in app-styles.css');
fs.writeFileSync(path.join(root, 'app-styles.css'), appCss, 'utf8');
console.log(`Wrote app-styles.css (${Buffer.byteLength(appCss, 'utf8')} bytes, local fonts only).`);

// 3. Assemble layout.html + all 11 sections/*.html verbatim (no wrapper elements).
let html = fs.readFileSync(path.join(sitepeelDir, 'layout.html'), 'utf8');
const placeholderRegex = /<!--\s*SECTION\s+\d+:\s*(sections\/[^\s]+)\s*-->/g;
const matches = [...html.matchAll(placeholderRegex)];
assert.equal(matches.length, 11, `Expected 11 section placeholders in layout.html, found ${matches.length}`);

html = html.replace(placeholderRegex, (_full, relPath) => {
  const sectionFile = path.join(sitepeelDir, relPath);
  assert.ok(fs.existsSync(sectionFile), `Missing section file: ${sectionFile}`);
  return fs.readFileSync(sectionFile, 'utf8');
});

assert.equal(
  (html.match(/<!--\s*SECTION\s+\d+:/g) || []).length,
  0,
  'Unreplaced SECTION placeholders remain in assembled HTML'
);

// 4. Deterministic local asset replacements and static fallback completion.
const exactHtmlReplacements = [
  [
    'https://truelabel-flame.vercel.app/favicon.ico?favicon.0vt055jriqdap.ico',
    './favicon.ico',
  ],
  [
    'https://images.openfoodfacts.org/images/products/890/105/800/3017/front_en.24.200.jpg',
    './assets/8901058003017.jpg',
  ],
  [
    'https://images.openfoodfacts.org/images/products/890/106/309/3522/front_en.28.200.jpg',
    './assets/8901063093522.jpg',
  ],
  [
    'https://images.openfoodfacts.org/images/products/890/601/050/2508/front_en.3.200.jpg',
    './assets/8906010502508.jpg',
  ],
  [
    '<span style="border-radius: 8px; padding: 0px 4px; font-weight: 700; background: rgba(0, 0, 0, 0); box-shadow: rgba(0, 0, 0, 0) 0px -4px 0px inset;">(INS 621)</span>',
    '<span style="border-radius: 8px; padding: 0px 4px; font-weight: 700; background: rgba(220, 38, 38, 0.2); box-shadow: rgb(220, 38, 38) 0px -4px 0px inset;">(INS 621)</span>',
  ],
  [
    '<a href="https://akshaymaru.xyz/" rel="noopener noreferrer" class="font-extrabold text-yellow underline decoration-2 underline-offset-4 hover:text-orange">Akshay Maru</a>',
    '<span class="font-extrabold text-yellow underline decoration-2 underline-offset-4">Satya</span>',
  ],
  [
    'style="display: flex; align-items: center; gap: 10px; background: rgb(255, 255, 255); border: 3px solid rgb(245, 158, 11); border-radius: 999px; padding: 8px 18px; font-size: 24px; opacity: 0.25; translate: 0px 8.93052px;"',
    'style="display: flex; align-items: center; gap: 10px; background: rgb(255, 255, 255); border: 3px solid rgb(245, 158, 11); border-radius: 999px; padding: 8px 18px; font-size: 24px; opacity: 1; translate: 0px;"',
  ],
  [
    'style="display: flex; align-items: center; gap: 10px; background: rgb(255, 255, 255); border: 3px solid rgb(220, 38, 38); border-radius: 999px; padding: 8px 18px; font-size: 24px; opacity: 0; translate: 0px 24px;"',
    'style="display: flex; align-items: center; gap: 10px; background: rgb(255, 255, 255); border: 3px solid rgb(220, 38, 38); border-radius: 999px; padding: 8px 18px; font-size: 24px; opacity: 1; translate: 0px;"',
  ],
];

for (const [from, to] of exactHtmlReplacements) {
  assert.ok(html.includes(from), `Missing expected snippet in assembled HTML:\n${from}`);
  html = html.replace(from, to);
}

// 5. Rewrite internal app navigation links so clicking Scan/Board/Rankings stays on our site.
html = html.replaceAll('href="https://truelabel-flame.vercel.app/', 'href="/');
assert.ok(
  !html.includes('href="https://truelabel-flame.vercel.app'),
  'External truelabel-flame.vercel.app link remains in index.html'
);

// 6. Add hero-reel.js right before </body>.
assert.ok(html.includes('</body>'), 'Missing </body> tag in layout.html');
html = html.replace('</body>', '<script src="./hero-reel.js" defer></script>\n</body>');

fs.writeFileSync(path.join(root, 'index.html'), html, 'utf8');
console.log(`Wrote index.html (${Buffer.byteLength(html, 'utf8')} bytes, all internal links rewritten locally).`);

// 7. Build deterministic public/ directory for Vercel CDN static delivery.
fs.rmSync(publicDir, { recursive: true, force: true });
fs.mkdirSync(publicDir, { recursive: true });

const staticFiles = [
  'index.html',
  'scan.html',
  'product.html',
  'dashboard.html',
  'rankings.html',
  'styles.css',
  'app-styles.css',
  'hero-reel.js',
  'favicon.ico',
];

for (const file of staticFiles) {
  const src = path.join(root, file);
  assert.ok(fs.existsSync(src), `Missing static file: ${src}`);
  fs.copyFileSync(src, path.join(publicDir, file));
}

const staticDirs = ['fonts', 'assets', 'js', 'vendor'];
for (const dir of staticDirs) {
  const src = path.join(root, dir);
  assert.ok(fs.existsSync(src), `Missing static directory: ${src}`);
  fs.cpSync(src, path.join(publicDir, dir), { recursive: true });
}

// Copy isomorphic scoring module needed by browser ES modules (/lib/scoring.mjs)
const publicLibDir = path.join(publicDir, 'lib');
fs.mkdirSync(publicLibDir, { recursive: true });
fs.copyFileSync(path.join(root, 'lib', 'scoring.mjs'), path.join(publicLibDir, 'scoring.mjs'));

// Final sanity assertion: no stale source-domain links in any built HTML/CSS/JS
for (const file of ['index.html', 'scan.html', 'product.html', 'dashboard.html', 'rankings.html', 'styles.css', 'app-styles.css']) {
  const text = fs.readFileSync(path.join(publicDir, file), 'utf8');
  assert.ok(!text.includes('truelabel-flame.vercel.app'), `Stale truelabel-flame.vercel.app reference found in public/${file}`);
  assert.ok(!/akshay|maru/i.test(text), `Stale Akshay Maru reference found in public/${file}`);
}

console.log('Assembled clean public/ output directory for Vercel deployment.');
