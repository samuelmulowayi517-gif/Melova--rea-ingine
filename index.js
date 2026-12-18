const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function corsHeaders(env) {
  const origin = env.ALLOWED_ORIGIN || '*';
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    'vary': 'Origin',
  };
}

function withCors(response, env) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(env))) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

async function submitSeparation(request, env) {
  if (!env.FAL_KEY) return json({ ok: false, error: 'FAL_KEY is missing in Worker secrets.' }, 500);
  if (!env.FAL_MODEL_ID) return json({ ok: false, error: 'FAL_MODEL_ID is missing. Set the exact fal model endpoint ID.' }, 500);

  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: 'Request body must be valid JSON.' }, 400); }

  const audioUrl = body.audio_url;
  if (typeof audioUrl !== 'string' || !validHttpUrl(audioUrl)) {
    return json({ ok: false, error: 'audio_url must be a valid public HTTP(S) URL to the audio file.' }, 400);
  }

  // Pass model_input to support the exact input schema of the configured fal model.
  // If omitted, the adapter uses the common { audio_url } shape.
  const modelInput = body.model_input && typeof body.model_input === 'object' && !Array.isArray(body.model_input)
    ? body.model_input
    : { [env.FAL_AUDIO_INPUT_FIELD || 'audio_url']: audioUrl };

  const endpoint = `https://queue.fal.run/${env.FAL_MODEL_ID}`;
  let upstream;
  try {
    upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'authorization': `Key ${env.FAL_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(modelInput),
    });
  } catch (error) {
    return json({ ok: false, error: 'Could not reach fal.ai queue.', detail: String(error) }, 502);
  }

  const raw = await upstream.text();
  let data;
  try { data = JSON.parse(raw); } catch { data = { raw }; }
  if (!upstream.ok) {
    return json({ ok: false, error: 'fal.ai rejected the separation request.', fal_status: upstream.status, details: data }, upstream.status);
  }
  return json({ ok: true, provider: 'fal.ai', model: env.FAL_MODEL_ID, ...data }, 202);
}

async function separationStatus(request, env) {
  if (!env.FAL_KEY) return json({ ok: false, error: 'FAL_KEY is missing in Worker secrets.' }, 500);
  const url = new URL(request.url);
  const statusUrl = url.searchParams.get('status_url');
  const responseUrl = url.searchParams.get('response_url');

  // Only accept fal queue URLs, to prevent this endpoint becoming an open proxy.
  const allowed = (value) => {
    if (!value) return false;
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && (u.hostname === 'queue.fal.run' || u.hostname.endsWith('.fal.run'));
    } catch { return false; }
  };
  if (responseUrl) {
    if (!allowed(responseUrl)) return json({ ok: false, error: 'Invalid fal response_url.' }, 400);
    const r = await fetch(responseUrl, { headers: { authorization: `Key ${env.FAL_KEY}` } });
    const t = await r.text();
    let d; try { d = JSON.parse(t); } catch { d = { raw: t }; }
    return json({ ok: r.ok, fal_status: r.status, result: d }, r.ok ? 200 : 502);
  }
  if (statusUrl) {
    if (!allowed(statusUrl)) return json({ ok: false, error: 'Invalid fal status_url.' }, 400);
    const r = await fetch(statusUrl, { headers: { authorization: `Key ${env.FAL_KEY}` } });
    const t = await r.text();
    let d; try { d = JSON.parse(t); } catch { d = { raw: t }; }
    return json({ ok: r.ok, fal_status: r.status, status: d }, r.ok ? 200 : 502);
  }
  return json({ ok: false, error: 'Provide status_url or response_url as a query parameter.' }, 400);
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    let response;
    if (url.pathname === '/api/separate' && request.method === 'POST') {
      response = await submitSeparation(request, env);
    } else if (url.pathname === '/api/separate/status' && request.method === 'GET') {
      response = await separationStatus(request, env);
    } else if (url.pathname === '/health' && request.method === 'GET') {
      response = json({ ok: true, service: 'MELOVA RÉA audio separation API', version: '1.0.0' });
    } else {
      response = json({ ok: false, error: 'Not found', routes: ['POST /api/separate', 'GET /api/separate/status', 'GET /health'] }, 404);
    }
    return withCors(response, env);
  },
};
