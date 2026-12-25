
// MELOVA REA ENGINE - Cloudflare Worker
// Audio upload gateway with Cloudflare R2
// Separation remains disabled until the fal.ai model is verified.

const MAX_UPLOAD_BYTES = 90 * 1024 * 1024;

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const configured = (env.ALLOWED_ORIGIN || "")
    .split(",").map(x => x.trim()).filter(Boolean);

  const allowed = configured.length
    ? configured.includes(origin)
    : origin.endsWith(".pages.dev");

  return {
    "Access-Control-Allow-Origin": allowed ? origin : (configured[0] || "*"),
    "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function safeFilename(value) {
  return String(value || "melova-audio")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
}

function validKey(key) {
  return typeof key === "string" &&
    key.length <= 180 &&
    /^[a-f0-9-]{36}-[a-zA-Z0-9._-]+$/i.test(key);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "MELOVA REA ENGINE",
        r2_bound: Boolean(env.AUDIO),
        fal_key_configured: Boolean(env.FAL_KEY),
        upload_ready: Boolean(env.AUDIO),
        separation_ready: false,
        routes: [
          "GET /api/health",
          "POST /api/audio/upload-url",
          "PUT /api/audio/upload/:key",
          "POST /api/audio/upload",
          "GET /api/audio/file/:key",
          "POST /api/audio/separate"
        ]
      }, 200, cors);
    }

    if (url.pathname === "/api/audio/upload-url" &&
        request.method === "POST") {

      if (!env.AUDIO) {
        return json({ ok: false, error: "R2 binding AUDIO missing." }, 503, cors);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "Invalid JSON." }, 400, cors);
      }

      const size = Number(body.file_size);
      const type = String(body.content_type || "").toLowerCase();

      if (!Number.isFinite(size) || size <= 0 || size > MAX_UPLOAD_BYTES) {
        return json({ ok: false, error: "Audio size limit: 90 MB." }, 413, cors);
      }

      if (!type.startsWith("audio/")) {
        return json({ ok: false, error: "Audio file required." }, 415, cors);
      }

      const key = `${crypto.randomUUID()}-${safeFilename(body.file_name)}`;
      const base = `${url.protocol}//${url.host}`;

      return json({
        ok: true,
        key,
        upload_url: `${base}/api/audio/upload/${encodeURIComponent(key)}`,
        file_url: `${base}/api/audio/file/${encodeURIComponent(key)}`,
        headers: { "Content-Type": type },
        expires_in: 900
      }, 200, cors);
    }

    const uploadMatch = url.pathname.match(/^\/api\/audio\/upload\/([^/]+)$/);

    if (uploadMatch && request.method === "PUT") {
      if (!env.AUDIO) {
        return json({ ok: false, error: "R2 binding AUDIO missing." }, 503, cors);
      }

      const key = decodeURIComponent(uploadMatch[1]);
      if (!validKey(key)) {
        return json({ ok: false, error: "Invalid upload key." }, 400, cors);
      }

      const size = Number(request.headers.get("Content-Length") || 0);
      const type = (request.headers.get("Content-Type") || "").toLowerCase();

      if (size > MAX_UPLOAD_BYTES) {
        return json({ ok: false, error: "Audio exceeds 90 MB." }, 413, cors);
      }

      if (!type.startsWith("audio/") || !request.body) {
        return json({ ok: false, error: "Invalid audio upload." }, 415, cors);
      }

      await env.AUDIO.put(key, request.body, {
        httpMetadata: { contentType: type },
        customMetadata: { uploadedAt: new Date().toISOString() }
      });

      return json({
        ok: true,
        key,
        file_url: `${url.origin}/api/audio/file/${encodeURIComponent(key)}`
      }, 201, cors);
    }

    // Legacy direct audio upload route
    if (url.pathname === "/api/audio/upload" && request.method === "POST") {
      if (!env.AUDIO) {
        return json({ ok: false, error: "R2 binding AUDIO missing." }, 503, cors);
      }

      const type = (request.headers.get("Content-Type") || "").toLowerCase();
      const size = Number(request.headers.get("Content-Length") || 0);

      if (!type.startsWith("audio/")) {
        return json({ ok: false, error: "Audio file required." }, 415, cors);
      }

      if (!size || size > MAX_UPLOAD_BYTES) {
        return json({ ok: false, error: "Audio size limit: 90 MB." }, 413, cors);
      }

      const key = `${crypto.randomUUID()}-upload`;
      await env.AUDIO.put(key, request.body, {
        httpMetadata: { contentType: type }
      });

      return json({ ok: true, key }, 201, cors);
    }

    const fileMatch = url.pathname.match(/^\/api\/audio\/file\/([^/]+)$/);

    if (fileMatch && ["GET", "HEAD"].includes(request.method)) {
      if (!env.AUDIO) {
        return json({ ok: false, error: "R2 binding AUDIO missing." }, 503, cors);
      }

      const key = decodeURIComponent(fileMatch[1]);

      if (!validKey(key)) {
        return json({ ok: false, error: "Invalid file key." }, 400, cors);
      }

      const object = await env.AUDIO.get(key);

      if (!object) {
        return json({ ok: false, error: "Audio file not found." }, 404, cors);
      }

      const headers = new Headers(cors);
      object.writeHttpMetadata(headers);
      headers.set("ETag", object.httpEtag);
      headers.set("Cache-Control", "private, max-age=300");
      headers.set("Content-Disposition", "inline");

      return new Response(
        request.method === "HEAD" ? null : object.body,
        { status: 200, headers }
      );
    }

    if (url.pathname === "/api/audio/separate" &&
        request.method === "POST") {
      return json({
        ok: false,
        separation_ready: false,
        error: "Separation engine not configured. Verify the fal.ai model and endpoint before activation."
      }, 501, cors);
    }

    return json({
      ok: false,
      error: "Route not found."
    }, 404, cors);
  }
};
