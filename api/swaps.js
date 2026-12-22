import { computeSwaps } from '../lib/off-client.mjs';

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const categoryId = url.searchParams.get('category') || '';
    const score = Number(url.searchParams.get('score') || 0);
    const code = url.searchParams.get('code') || '';
    const name = url.searchParams.get('name') || '';
    const full = url.searchParams.get('full') === '1';

    const data = await computeSwaps({ categoryId, score, code, name, full });
    if (!data) {
      return Response.json({ error: 'Category not found' }, { status: 404 });
    }
    return Response.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=43200',
      },
    });
  } catch (err) {
    console.error('GET /api/swaps failed:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
