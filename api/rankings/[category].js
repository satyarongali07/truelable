import { fetchCategoryRankings } from '../../lib/off-client.mjs';

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const rawCat = url.searchParams.get('category') || url.pathname.split('/').filter(Boolean).pop() || '';
    const categoryId = rawCat.replace(/[^a-z-]/gi, '').toLowerCase();
    const data = await fetchCategoryRankings(categoryId);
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
    console.error('GET /api/rankings/[category] failed:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
