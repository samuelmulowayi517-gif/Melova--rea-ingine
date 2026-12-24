function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function validPath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') &&
    !path.includes('..') && !/[\\\u0000-\u001f]/.test(path);
}

export async function onRequestPost({ request }) {
  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: 'INVALID_JSON', message: 'Le corps doit être un JSON valide.' }, 400); }

  const targets = body?.targets;
  if (!Array.isArray(targets) || targets.length === 0 || targets.length > 30) {
    return json({ ok: false, error: 'INVALID_TARGETS', message: 'Fournir entre 1 et 30 chemins dans targets.' }, 400);
  }
  if (!targets.every(validPath)) {
    return json({ ok: false, error: 'INVALID_PATH', message: 'Chaque chemin doit être local, absolu et sans traversal.' }, 400);
  }

  const origin = new URL(request.url).origin;
  const results = await Promise.all(targets.map(async (path) => {
    try {
      const response = await fetch(new URL(path, origin), { method: 'GET', headers: { 'accept': '*/*' } });
      const contentType = response.headers.get('content-type') || '';
      const isJavaScript = /javascript|ecmascript/i.test(contentType);
      const isHtmlFallback = /text\/html/i.test(contentType);
      const ok = response.ok && !isHtmlFallback;
      return {
        path,
        ok,
        httpStatus: response.status,
        contentType,
        javascriptExpected: /\.m?js(?:\?|$)/i.test(path),
        javascriptContentType: isJavaScript,
        diagnosis: !response.ok ? 'HTTP_ERROR' : isHtmlFallback ? 'HTML_FALLBACK_INSTEAD_OF_ASSET' : 'AVAILABLE'
      };
    } catch (error) {
      return { path, ok: false, diagnosis: 'FETCH_FAILED', message: String(error?.message || error) };
    }
  }));

  const failed = results.filter(item => !item.ok || (item.javascriptExpected && !item.javascriptContentType));
  return json({
    ok: failed.length === 0,
    service: 'MELOVA AUTO CONFIG API',
    module: 'diagnose',
    timestamp: new Date().toISOString(),
    summary: { checked: results.length, passed: results.length - failed.length, failed: failed.length },
    results
  }, 200);
}
