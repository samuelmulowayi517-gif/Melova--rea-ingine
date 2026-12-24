function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  return json({
    ok: true,
    service: 'MELOVA AUTO CONFIG API',
    module: 'health',
    status: 'operational',
    timestamp: new Date().toISOString(),
    requestId: crypto.randomUUID(),
    origin: url.origin,
    dependencies: { openai: 'not_required', externalApi: 'not_required' }
  });
}
