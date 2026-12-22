import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fetchProductByCode, fetchCategoryRankings, computeSwaps } from '../lib/off-client.mjs';
import { getBoardSummary, shareToBoard } from '../lib/board-store.mjs';
import { generateCardSvg } from '../lib/card-svg.mjs';
import { scoreProduct } from '../lib/scoring.mjs';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendFile(res, absPath, cacheControl = 'no-store') {
  fs.stat(absPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': cacheControl,
    });
    fs.createReadStream(absPath).pipe(res);
  });
}

function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleImageProxy(res, reqUrl) {
  const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
  const target = reqUrl.searchParams.get('url') || '';
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    sendJson(res, 400, { error: 'Invalid URL' });
    return;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'images.openfoodfacts.org') {
    sendJson(res, 403, { error: 'Origin not allowed' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'TrueLabel/1.0' },
      signal: controller.signal,
    });
    if (!upstream.ok) {
      res.writeHead(upstream.status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Upstream error');
      return;
    }
    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      sendJson(res, 502, { error: 'Upstream response is not an image' });
      return;
    }
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      sendJson(res, 413, { error: 'Image too large' });
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      sendJson(res, 413, { error: 'Image too large' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=86400',
    });
    res.end(buf);
  } catch {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Image fetch failed');
  } finally {
    clearTimeout(timer);
  }
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
      const pathname = decodeURIComponent(reqUrl.pathname);
      const method = req.method || 'GET';

      // --- API routes ---
      if (pathname.startsWith('/api/product/') && method === 'GET') {
        const code = pathname.slice('/api/product/'.length).replace(/\D/g, '');
        if (code.length < 6 || code.length > 14) {
          sendJson(res, 400, { error: 'Invalid barcode' });
          return;
        }
        const product = await fetchProductByCode(code);
        if (!product) {
          sendJson(res, 404, { error: 'Product not found' });
          return;
        }
        sendJson(res, 200, { product });
        return;
      }

      if (pathname === '/api/swaps' && method === 'GET') {
        const categoryId = reqUrl.searchParams.get('category') || '';
        const score = Number(reqUrl.searchParams.get('score') || 0);
        const code = reqUrl.searchParams.get('code') || '';
        const name = reqUrl.searchParams.get('name') || '';
        const full = reqUrl.searchParams.get('full') === '1';
        const data = await computeSwaps({ categoryId, score, code, name, full });
        if (!data) {
          sendJson(res, 404, { error: 'Category not found' });
          return;
        }
        sendJson(res, 200, data);
        return;
      }

      if (pathname.startsWith('/api/rankings/') && method === 'GET') {
        const categoryId = pathname.slice('/api/rankings/'.length).replace(/[^a-z-]/gi, '').toLowerCase();
        const data = await fetchCategoryRankings(categoryId);
        if (!data) {
          sendJson(res, 404, { error: 'Category not found' });
          return;
        }
        sendJson(res, 200, data);
        return;
      }

      if (pathname === '/api/board' && method === 'GET') {
        sendJson(res, 200, await getBoardSummary());
        return;
      }

      if (pathname === '/api/board' && method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, 400, { error: err.message });
          return;
        }
        const clientIp =
          (req.headers['x-forwarded-for'] && String(req.headers['x-forwarded-for']).split(',')[0].trim()) ||
          req.socket.remoteAddress ||
          'local';
        const result = await shareToBoard(body.code, clientIp);
        if (result.invalid) {
          sendJson(res, 400, { error: 'Invalid barcode' });
          return;
        }
        if (result.rateLimited) {
          sendJson(res, 429, { error: 'Rate limit reached' });
          return;
        }
        if (result.notFound) {
          sendJson(res, 404, { error: 'Product not found' });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      if (pathname.startsWith('/api/card/') && method === 'GET') {
        const code = pathname.slice('/api/card/'.length).replace(/\D/g, '');
        const product = await fetchProductByCode(code);
        if (!product) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Product not found');
          return;
        }
        const svg = generateCardSvg(scoreProduct(product));
        res.writeHead(200, {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(svg);
        return;
      }

      if (pathname === '/api/image-proxy' && method === 'GET') {
        await handleImageProxy(res, reqUrl);
        return;
      }

      // --- Clean HTML Page routes ---
      if (pathname === '/' || pathname === '/index.html') {
        sendFile(res, path.join(ROOT, 'index.html'));
        return;
      }
      if (pathname === '/scan' || pathname === '/scan/') {
        sendFile(res, path.join(ROOT, 'scan.html'));
        return;
      }
      if (pathname === '/dashboard' || pathname === '/dashboard/') {
        sendFile(res, path.join(ROOT, 'dashboard.html'));
        return;
      }
      if (/^\/p\/\d{6,14}\/?$/.test(pathname)) {
        sendFile(res, path.join(ROOT, 'product.html'));
        return;
      }
      if (/^\/rankings\/[a-z-]+\/?$/i.test(pathname)) {
        sendFile(res, path.join(ROOT, 'rankings.html'));
        return;
      }

      // --- Safe static asset allowlist ---
      const safePath = path.resolve(ROOT, '.' + pathname);
      if (!safePath.startsWith(ROOT)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      const rel = path.relative(ROOT, safePath).replace(/\\/g, '/');
      const allowedStatic =
        ['styles.css', 'app-styles.css', 'hero-reel.js', 'favicon.ico'].includes(rel) ||
        rel.startsWith('fonts/') ||
        rel.startsWith('assets/') ||
        rel.startsWith('lib/') ||
        rel.startsWith('js/') ||
        rel.startsWith('vendor/');

      if (!allowedStatic) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      sendFile(res, safePath);
    } catch (err) {
      console.error('Server error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Internal server error' });
      }
    }
  });
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const server = createAppServer();
  server.listen(PORT, HOST, () => {
    console.log(`TrueLabel full-stack server listening at http://${HOST}:${PORT}/`);
  });
}
