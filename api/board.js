import { getBoardSummary, shareToBoard } from '../lib/board-store.mjs';

const MAX_BODY_BYTES = 16 * 1024;

export async function GET() {
  try {
    const summary = await getBoardSummary();
    return Response.json(summary, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('GET /api/board failed:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
      return Response.json({ error: 'Body too large' }, { status: 413 });
    }

    let body;
    try {
      body = rawText ? JSON.parse(rawText) : {};
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const forwarded = request.headers.get('x-forwarded-for');
    const clientIp =
      (forwarded && forwarded.split(',')[0].trim()) ||
      request.headers.get('x-real-ip') ||
      'unknown';

    const result = await shareToBoard(body?.code, clientIp);
    if (result.invalid) {
      return Response.json({ error: 'Invalid barcode' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
    }
    if (result.rateLimited) {
      return Response.json({ error: 'Rate limit reached' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
    }
    if (result.notFound) {
      return Response.json({ error: 'Product not found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }
    return Response.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('POST /api/board failed:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
