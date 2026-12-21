// MELOVA RÉA ENGINE — Worker API unifiée avec MELOVA Progression 30
// Routes principales :
// POST /api/audio/upload-url
// POST /api/audio/separate
// GET  /api/audio/separate/status?status_url=... ou ?response_url=...
// Alias de compatibilité : /api/separate et /api/separate/status
// GET /health, GET /api/version, GET /api/engines/status

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const MODEL = "fal-ai/demucs";
const MAX_FILE_SIZE = 90 * 1024 * 1024;

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...corsHeaders(), ...extra }
  });
}

function corsHeaders(env = {}) {
  return {
    "access-control-allow-origin": env.ALLOWED_ORIGIN || "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

function validFalAudioUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.hostname === "fal.media" || u.hostname.endsWith(".fal.media"));
  } catch {
    return false;
  }
}

async function readJson(request, limit = 12000) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > limit) throw new Error("Payload trop volumineux.");
  const text = await request.text();
  if (text.length > limit) throw new Error("Payload trop volumineux.");
  try { return JSON.parse(text); }
  catch { throw new Error("Corps JSON invalide."); }
}

async function uploadUrl(request, env) {
  if (!env.FAL_KEY) return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503);
  let input;
  try { input = await readJson(request, 4000); }
  catch (e) { return json({ ok: false, error: e.message }, 400); }

  const fileName = typeof input.file_name === "string"
    ? input.file_name.replace(/[^\w.() -]/g, "_").slice(0, 120)
    : "melova-audio.mp3";
  const contentType = typeof input.content_type === "string" && input.content_type.startsWith("audio/")
    ? input.content_type : "audio/mpeg";
  const fileSize = Number(input.file_size);
  if (!Number.isFinite(fileSize) || fileSize < 1 || fileSize > MAX_FILE_SIZE) {
    return json({ ok: false, error: "Fichier audio invalide ou supérieur à 90 Mo." }, 413);
  }

  try {
    const upstream = await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", {
      method: "POST",
      headers: { authorization: `Key ${env.FAL_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ file_name: fileName, content_type: contentType })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || typeof data.upload_url !== "string" || typeof data.file_url !== "string") {
      return json({ ok: false, error: "FAL_UPLOAD_INIT_FAILED", provider_status: upstream.status }, 502);
    }
    return json({ ok: true, upload_url: data.upload_url, file_url: data.file_url, headers: data.headers || {} });
  } catch {
    return json({ ok: false, error: "FAL_UPLOAD_NETWORK_ERROR" }, 502);
  }
}

async function separateAudio(request, env) {
  if (!env.FAL_KEY) return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503);
  let input;
  try { input = await readJson(request, 12000); }
  catch (e) { return json({ ok: false, error: e.message }, 400); }

  const audioUrl = input.audio_url;
  if (!validFalAudioUrl(audioUrl)) {
    return json({ ok: false, error: "AUDIO_URL_MUST_BE_A_VALID_FAL_CDN_URL" }, 400);
  }

  const model = env.FAL_MODEL_ID || MODEL;
  try {
    const upstream = await fetch(`https://fal.run/${model}`, {
      method: "POST",
      headers: { authorization: `Key ${env.FAL_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        audio_url: audioUrl,
        model: input.demucs_model || "htdemucs_6s",
        stems: ["vocals", "drums", "bass", "other", "guitar", "piano"],
        output_format: "mp3"
      })
    });
    const result = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return json({ ok: false, error: "FAL_SEPARATION_FAILED", provider_status: upstream.status }, 502);
    }

    const stems = {};
    for (const name of ["vocals", "drums", "bass", "other", "guitar", "piano"]) {
      const item = result?.[name];
      if (item && typeof item.url === "string" && item.url.startsWith("https://")) {
        stems[name] = {
          url: item.url,
          content_type: item.content_type || "audio/mpeg",
          file_name: item.file_name || `${name}.mp3`
        };
      }
    }
    if (!stems.vocals) return json({ ok: false, error: "FAL_NO_VOCAL_STEM_RETURNED" }, 502);
    return json({ ok: true, provider: "fal.ai", model, stems });
  } catch {
    return json({ ok: false, error: "FAL_SEPARATION_NETWORK_ERROR" }, 502);
  }
}

async function separationStatus(request, env) {
  if (!env.FAL_KEY) return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503);
  const url = new URL(request.url);
  const statusUrl = url.searchParams.get("status_url");
  const responseUrl = url.searchParams.get("response_url");
  const target = responseUrl || statusUrl;
  if (!target) return json({ ok: false, error: "STATUS_URL_OR_RESPONSE_URL_REQUIRED" }, 400);

  let parsed;
  try { parsed = new URL(target); } catch { return json({ ok: false, error: "INVALID_FAL_QUEUE_URL" }, 400); }
  if (parsed.protocol !== "https:" || !(parsed.hostname === "queue.fal.run" || parsed.hostname.endsWith(".fal.run"))) {
    return json({ ok: false, error: "INVALID_FAL_QUEUE_URL" }, 400);
  }
  try {
    const upstream = await fetch(target, { headers: { authorization: `Key ${env.FAL_KEY}` } });
    const data = await upstream.json().catch(() => ({}));
    return json(
      responseUrl ? { ok: upstream.ok, result: data } : { ok: upstream.ok, status: data },
      upstream.ok ? 200 : 502
    );
  } catch {
    return json({ ok: false, error: "FAL_STATUS_NETWORK_ERROR" }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(env) });

    const path = url.pathname.replace(/\/+$/, "") || "/";
    let response;

    if ((path === "/api/audio/upload-url" || path === "/api/audio/upload") && request.method === "POST") {
      response = await uploadUrl(request, env);
    } else if ((path === "/api/audio/separate" || path === "/api/separate") && request.method === "POST") {
      response = await separateAudio(request, env);
    } else if ((path === "/api/audio/separate/status" || path === "/api/separate/status") && request.method === "GET") {
      response = await separationStatus(request, env);
    } else if ((path === "/health" || path === "/api/health") && request.method === "GET") {
      response = json({ ok: true, service: "MELOVA RÉA ENGINE", audioApi: "unified-v1" });
    } else if (path === "/api/version" && request.method === "GET") {
      response = json({ ok: true, service: "MELOVA RÉA ENGINE", api: "unified-v1" });
    } else if (path === "/api/engines/status" && request.method === "GET") {
      response = json({
        ok: Boolean(env.FAL_KEY),
        service: "MELOVA RÉA ENGINE",
        routes: {
          audioUpload: "POST /api/audio/upload-url",
          audioSeparation: "POST /api/audio/separate",
          audioStatus: "GET /api/audio/separate/status"
        },
        falKeyConfigured: Boolean(env.FAL_KEY),
        note: "La présence de FAL_KEY ne prouve pas à elle seule que l'authentification fournisseur est valide."
      }, env.FAL_KEY ? 200 : 503);
    } else {
      response = json({ ok: false, error: "NOT_FOUND" }, 404);
    }

    const headers = new Headers(response.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "no-referrer");
    headers.set("x-request-id", crypto.randomUUID());
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
};
