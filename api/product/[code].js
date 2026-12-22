import { fetchProductByCode } from '../../lib/off-client.mjs';

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const rawCode = url.searchParams.get('code') || url.pathname.split('/').filter(Boolean).pop() || '';
    const code = rawCode.replace(/\D/g, '');
    if (code.length < 6 || code.length > 14) {
      return Response.json({ error: 'Invalid barcode' }, { status: 400 });
    }
    const product = await fetchProductByCode(code);
    if (!product) {
      return Response.json({ error: 'Product not found' }, { status: 404 });
    }
    return Response.json(
      { product },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (err) {
    console.error('GET /api/product/[code] failed:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
