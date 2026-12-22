import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Simulate Vercel serverless environment BEFORE importing API handlers.
process.env.VERCEL = '1';
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

const root = process.cwd();
const publicDir = path.join(root, 'public');

console.log('=== 1. Checking vercel.json ===');
const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
for (const key of ['buildCommand', 'outputDirectory', 'cleanUrls', 'rewrites', 'headers', 'functions']) {
  assert.ok(key in vercelConfig, `vercel.json missing key: ${key}`);
}
assert.equal(vercelConfig.outputDirectory, 'public');
assert.equal(vercelConfig.cleanUrls, true);
console.log('OK vercel.json valid');

console.log('\n=== 2. Checking public/ output ===');
const requiredFiles = [
  'index.html',
  'scan.html',
  'product.html',
  'dashboard.html',
  'rankings.html',
  'styles.css',
  'app-styles.css',
  'hero-reel.js',
  'favicon.ico',
  'fonts/plus-jakarta-sans.woff2',
  'fonts/anton.woff2',
  'assets/8901058003017.jpg',
  'assets/8901063093522.jpg',
  'assets/8906010502508.jpg',
  'vendor/zxing.min.js',
  'vendor/jspdf.umd.min.js',
  'lib/scoring.mjs',
  'js/ui-components.mjs',
  'js/pdf-report.mjs',
  'js/share-card.mjs',
  'js/report-view.mjs',
  'js/scanner.mjs',
];
for (const rel of requiredFiles) {
  const full = path.join(publicDir, rel);
  assert.ok(fs.existsSync(full), `Missing public/${rel}`);
  const stat = fs.statSync(full);
  assert.ok(stat.size > 0, `Empty file: public/${rel}`);
}
console.log(`OK all ${requiredFiles.length} required public/ files exist and are non-empty`);

console.log('\n=== 3. Checking for hardcoded localhost/source URLs in public/ ===');
const scanTargets = [
  ...['index.html', 'scan.html', 'product.html', 'dashboard.html', 'rankings.html', 'styles.css', 'app-styles.css', 'hero-reel.js'].map((f) => path.join(publicDir, f)),
  ...fs.readdirSync(path.join(publicDir, 'js')).map((f) => path.join(publicDir, 'js', f)),
];
for (const file of scanTargets) {
  const content = fs.readFileSync(file, 'utf8');
  assert.ok(!content.includes('truelabel-flame.vercel.app'), `Found truelabel-flame.vercel.app in ${file}`);
  assert.ok(!content.includes('127.0.0.1'), `Found 127.0.0.1 in ${file}`);
  assert.ok(!/akshay|maru/i.test(content), `Found Akshay Maru reference in ${file}`);
}
console.log(`OK ${scanTargets.length} built files clean of hardcoded dev/source URLs`);

console.log('\n=== 4. Testing all 6 Vercel Functions under VERCEL=1 ===');
const { GET: getProduct } = await import('../api/product/[code].js');
const { GET: getSwaps } = await import('../api/swaps.js');
const { GET: getRankings } = await import('../api/rankings/[category].js');
const { GET: getBoard, POST: postBoard } = await import('../api/board.js');
const { GET: getCard } = await import('../api/card/[code].js');
const { GET: getImageProxy } = await import('../api/image-proxy.js');

// Product
{
  const rOk = await getProduct(new Request('https://example.vercel.app/api/product/8901058000290'));
  assert.equal(rOk.status, 200, 'Expected 200 for valid product');
  const dOk = await rOk.json();
  assert.equal(dOk.product.code, '8901058000290');

  const rBad = await getProduct(new Request('https://example.vercel.app/api/product/abc'));
  assert.equal(rBad.status, 400, 'Expected 400 for invalid barcode');

  const rNf = await getProduct(new Request('https://example.vercel.app/api/product/0000000000000'));
  assert.equal(rNf.status, 404, 'Expected 404 for unknown barcode');
  console.log('OK api/product/[code].js (200 / 400 / 404)');
}

// Swaps
{
  const rOk = await getSwaps(
    new Request('https://example.vercel.app/api/swaps?category=instant-noodles&score=39&code=8901058000290&name=maggi&full=0')
  );
  assert.equal(rOk.status, 200, 'Expected 200 for valid swaps');
  const dOk = await rOk.json();
  assert.ok(Array.isArray(dOk.swaps), 'Expected swaps array');

  const rNf = await getSwaps(new Request('https://example.vercel.app/api/swaps?category=nonexistent'));
  assert.equal(rNf.status, 404, 'Expected 404 for invalid swaps category');
  console.log(`OK api/swaps.js (200, ${dOk.swaps.length} swaps, 404 invalid)`);
}

// Rankings
{
  const rOk = await getRankings(new Request('https://example.vercel.app/api/rankings/instant-noodles'));
  assert.equal(rOk.status, 200, 'Expected 200 for valid category rankings');
  const dOk = await rOk.json();
  assert.ok(Array.isArray(dOk.items) && dOk.items.length > 0, 'Expected non-empty rankings items');

  const rNf = await getRankings(new Request('https://example.vercel.app/api/rankings/nonexistent'));
  assert.equal(rNf.status, 404, 'Expected 404 for unknown category');
  console.log(`OK api/rankings/[category].js (200, ${dOk.items.length} items, 404 invalid)`);
}

// Board
{
  const rGet = await getBoard();
  assert.equal(rGet.status, 200, 'Expected 200 for GET /api/board');
  const dGet = await rGet.json();
  assert.equal(dGet.storage, 'ephemeral', 'Expected ephemeral storage under VERCEL=1 without Redis env');
  assert.ok(dGet.stats.productCount > 0 && Array.isArray(dGet.lowestScores), 'Expected populated board stats');

  const rPost = await postBoard(
    new Request('https://example.vercel.app/api/board', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
      body: JSON.stringify({ code: '8901058000290' }),
    })
  );
  assert.equal(rPost.status, 200, 'Expected 200 for POST /api/board');
  const dPost = await rPost.json();
  assert.ok(['shared', 'already'].includes(dPost.status), `Unexpected POST status: ${dPost.status}`);
  console.log(`OK api/board.js (GET storage=${dGet.storage}, POST status=${dPost.status}, shares=${dPost.shares})`);
}

// Card SVG
{
  const rOk = await getCard(new Request('https://example.vercel.app/api/card/8901058000290'));
  assert.equal(rOk.status, 200, 'Expected 200 for card SVG');
  assert.ok((rOk.headers.get('content-type') || '').includes('image/svg+xml'), 'Expected image/svg+xml');
  const svg = await rOk.text();
  assert.ok(svg.includes('<svg'), 'Expected SVG markup');
  console.log(`OK api/card/[code].js (200 image/svg+xml, ${svg.length} bytes)`);
}

// Image Proxy
{
  const rEvil = await getImageProxy(
    new Request('https://example.vercel.app/api/image-proxy?url=' + encodeURIComponent('https://evil.example/x.jpg'))
  );
  assert.equal(rEvil.status, 403, 'Expected 403 SSRF block');

  const rBad = await getImageProxy(new Request('https://example.vercel.app/api/image-proxy?url=not-a-url'));
  assert.equal(rBad.status, 400, 'Expected 400 for invalid URL');

  const rOk = await getImageProxy(
    new Request(
      'https://example.vercel.app/api/image-proxy?url=' +
        encodeURIComponent('https://images.openfoodfacts.org/images/products/890/105/800/0290/front_en.36.200.jpg')
    )
  );
  assert.equal(rOk.status, 200, 'Expected 200 for valid Open Food Facts image');
  assert.ok((rOk.headers.get('content-type') || '').startsWith('image/'), 'Expected image/* content-type');
  assert.equal(rOk.headers.get('x-content-type-options'), 'nosniff');
  console.log('OK api/image-proxy.js (403 SSRF block / 400 invalid / 200 image/*)');
}

console.log('\nALL VERCEL DEPLOY-READINESS CHECKS PASSED.');
