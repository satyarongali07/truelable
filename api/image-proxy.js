const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export async function GET(request) {
  const url = new URL(request.url);
  const target = url.searchParams.get('url') || '';
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return Response.json({ error: 'Invalid URL' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'images.openfoodfacts.org') {
    return Response.json({ error: 'Origin not allowed' }, { status: 403 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'TrueLabel/1.0' },
      signal: controller.signal,
    });
    if (!upstream.ok) {
      return new Response('Upstream error', { status: upstream.status });
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return Response.json({ error: 'Upstream response is not an image' }, { status: 502 });
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return Response.json({ error: 'Image too large' }, { status: 413 });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      return Response.json({ error: 'Image too large' }, { status: 413 });
    }

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    console.error('GET /api/image-proxy failed:', err);
    return new Response('Image fetch failed', { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
