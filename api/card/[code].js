import { fetchProductByCode } from '../../lib/off-client.mjs';
import { scoreProduct } from '../../lib/scoring.mjs';
import { generateCardSvg } from '../../lib/card-svg.mjs';

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const rawCode = url.searchParams.get('code') || url.pathname.split('/').filter(Boolean).pop() || '';
    const code = rawCode.replace(/\D/g, '');
    if (code.length < 6 || code.length > 14) {
      return new Response('Invalid barcode', { status: 400 });
    }
    const product = await fetchProductByCode(code);
    if (!product) {
      return new Response('Product not found', { status: 404 });
    }
    const svg = generateCardSvg(scoreProduct(product));
    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.error('GET /api/card/[code] failed:', err);
    return new Response('Internal server error', { status: 500 });
  }
}
