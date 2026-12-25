
const MAX_UPLOAD_BYTES = 90 * 1024 * 1024;
const AUDIO_KEY_RE = /^[a-f0-9-]{36}$/i;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const configured = (env.ALLOWED_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean);
  const allowed = configured.length ? configured.includes(origin) : origin.endsWith('.pages.dev');
  return {
    'Access-Control-Allow-Origin': allowed ? origin : (configured[0] || '*'),
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers
    }
  });
}

function safeFilename(value) {
  return String(value || 'melova-audio')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({
        ok: true,
        service: 'MELOVA REA R2 upload gateway',
        routes: [
          'POST /api/audio/upload-url',
          'PUT /api/audio/upload/:key',
          'GET /api/audio/file/:key'
        ],
        r2_bound: Boolean(env.AUDIO),
        fal_key_configured: Boolean(env.FAL_KEY),
        separation_ready: false,
        note: 'R2 upload is available when AUDIO is bound. Separation provider route requires a verified fal.ai model configuration.'
      }, 200, cors);
    }

    if (url.pathname === '/api/audio/upload-url' && request.method === 'POST') {
      if (!env.AUDIO) {
        return json({
          ok: false,
          error: 'R2 binding AUDIO is not configured.'
        }, 503, cors);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({
          ok: false,
          error: 'Invalid JSON request.'
        }, 400, cors);
      }

      const size = Number(body.file_size);
      const contentType = String(body.content_type || 'application/octet-stream').toLowerCase();

      if (!Number.isFinite(size) || size <= 0 || size > MAX_UPLOAD_BYTES) {
        return json({
          ok: false,
          error: 'Audio size must be between 1 byte and 90 MB.'
        }, 413, cors);
      }

      if (!contentType.startsWith('audio/')) {
        return json({
          ok: false,
          error: 'Only audio content types are accepted.'
        }, 415, cors);
      }

      const key = `${crypto.randomUUID()}-${safeFilename(body.file_name)}`;
      const base = `${url.protocol}//${url.host}`;

      return json({
        ok: true,
        key,
        upload_url: `${base}/api/audio/upload/${encodeURIComponent(key)}`,
        file_url: `${base}/api/audio/file/${encodeURIComponent(key)}`,
        headers: { 'Content-Type': contentType },
        expires_in: 900
      }, 200, cors);
    }

    const uploadMatch = url.pathname.match(/^\/api\/audio\/upload\/([^/]+)$/);

    if (uploadMatch && request.method === 'PUT') {
      if (!env.AUDIO) {
        return json({
          ok: false,
          error: 'R2 binding AUDIO is not configured.'
        }, 503, cors);
      }

      const key = decodeURIComponent(uploadMatch[1]);

      if (!key || key.length > 180 || !/^[a-f0-9-]{36}-[a-zA-Z0-9._-]+$/i.test(key)) {
        return json({
          ok: false,
          error: 'Invalid upload key.'
        }, 400, cors);
      }

      const contentLength = Number(request.headers.get('Content-Length') || 0);

      if (contentLength > MAX_UPLOAD_BYTES) {
        return json({
          ok: false,
          error: 'Audio size exceeds 90 MB.'
        }, 413, cors);
      }

      const contentType = (request.headers.get('Content-Type') || 'application/octet-stream').toLowerCase();

      if (!contentType.startsWith('audio/')) {
        return json({
          ok: false,
          error: 'Only audio content types are accepted.'
        }, 415, cors);
      }

      if (!request.body) {
        return json({
          ok: false,
          error: 'Upload body is empty.'
        }, 400, cors);
      }

      await env.AUDIO.put(key, request.body, {
        httpMetadata: { contentType },
        customMetadata: { uploadedAt: new Date().toISOString() }
      });

      return json({
        ok: true,
        key,
        file_url: `${url.protocol}//${url.host}/api/audio/file/${encodeURIComponent(key)}`
      }, 201, cors);
    }

    const fileMatch = url.pathname.match(/^\/api\/audio\/file\/([^/]+)$/);

    if (fileMatch && (request.method === 'GET' || request.method === 'HEAD')) {
      if (!env.AUDIO) {
        return json({
          ok: false,
          error: 'R2 binding AUDIO is not configured.'
        }, 503, cors);
      }

      const key = decodeURIComponent(fileMatch[1]);

      if (!key || key.length > 180 || !/^[a-f0-9-]{36}-[a-zA-Z0-9._-]+$/i.test(key)) {
        return json({
          ok: false,
          error: 'Invalid file key.'
        }, 400, cors);
      }

      const object = await env.AUDIO.get(key);

      if (!object) {
        return json({
          ok: false,
          error: 'Audio file not found.'
        }, 404, cors);
      }

      const headers = new Headers(cors);
      object.writeHttpMetadata(headers);
      headers.set('ETag', object.httpEtag);
      headers.set('Cache-Control', 'private, max-age=300');
      headers.set('Content-Disposition', 'inline');

      return new Response(request.method === 'HEAD' ? null : object.body, {
        status: 200,
        headers
      });
    }

    if (url.pathname === '/api/audio/separate' && request.method === 'POST') {
      return json({
        ok: false,
        error: 'Separation route is not activated in this R2 upload package. Configure and validate the fal.ai model endpoint before enabling paid processing.'
      }, 501, cors);
    }

    return json({
      ok: false,
      error: 'Route not found.'
    }, 404, cors);
  }
};
