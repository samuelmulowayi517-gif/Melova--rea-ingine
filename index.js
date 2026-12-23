// MELOVA RÉA ENGINE — API unifiée
// Compatible avec MELOVA Progression 30
// Routes:
// POST /api/audio/upload-url
// POST /api/audio/separate
// GET  /api/audio/separate/status?status_url=... ou ?response_url=...
// GET  /api/autoconfig/diagnostics
// GET  /health, /api/version, /api/engines/status, /api/connection-tests

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};
const DEFAULT_MODEL = "fal-ai/demucs";
const API_VERSION = "unified-v3";
const MAX_FILE_SIZE = 90 * 1024 * 1024;
const STEMS = ["vocals", "drums", "bass", "other", "guitar", "piano"];
const ROUTES = {
  audioUpload: "POST /api/audio/upload-url",
  audioSeparation: "POST /api/audio/separate",
  audioStatus: "GET /api/audio/separate/status",
  diagnostics: "GET /api/autoconfig/diagnostics",
  connectionTests: "GET /api/connection-tests"
};

function corsHeaders(env = {}) {
  const headers = {
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
  // Never use wildcard CORS for an API that can spend the owner's fal.ai credits.
  if (env.ALLOWED_ORIGIN) headers["access-control-allow-origin"] = env.ALLOWED_ORIGIN;
  return headers;
}

function originAllowed(request, env = {}) {
  const origin = request.headers.get("Origin");
  // Non-browser clients without an Origin header remain usable for diagnostics.
  if (!origin) return true;
  return Boolean(env.ALLOWED_ORIGIN) && origin === env.ALLOWED_ORIGIN;
}

function json(data, status = 200, env = {}, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...corsHeaders(env), ...extra }
  });
}

function isAllowedFalMediaUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      (u.hostname === "fal.media" || u.hostname.endsWith(".fal.media"));
  } catch {
    return false;
  }
}

function isAllowedFalQueueUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      u.hostname === "queue.fal.run";
  } catch {
    return false;
  }
}

async function readJson(request, limit = 12000) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > limit) throw new Error("Payload trop volumineux.");
  const body = await request.text();
  if (body.length > limit) throw new Error("Payload trop volumineux.");
  try { return JSON.parse(body); }
  catch { throw new Error("Corps JSON invalide."); }
}

function collectStems(result) {
  const stems = {};
  for (const name of STEMS) {
    const item = result?.[name];
    if (item && typeof item.url === "string" && item.url.startsWith("https://")) {
      stems[name] = {
        url: item.url,
        content_type: item.content_type || "audio/mpeg",
        file_name: item.file_name || `${name}.mp3`
      };
    }
  }
  return stems;
}

async function uploadUrl(request, env) {
  if (!env.FAL_KEY) {
    return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503, env);
  }

  let input;
  try { input = await readJson(request, 4000); }
  catch (e) { return json({ ok: false, error: e.message }, 400, env); }

  const fileName = typeof input.file_name === "string"
    ? input.file_name.replace(/[^\w.() -]/g, "_").slice(0, 120)
    : "melova-audio.mp3";
  const contentType = typeof input.content_type === "string" &&
    input.content_type.startsWith("audio/")
      ? input.content_type : "audio/mpeg";
  const fileSize = Number(input.file_size);

  if (!Number.isFinite(fileSize) || fileSize < 1 || fileSize > MAX_FILE_SIZE) {
    return json({ ok: false, error: "Fichier audio invalide ou supérieur à 90 Mo." }, 413, env);
  }

  try {
    const upstream = await fetch(
      "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",
      {
        method: "POST",
        headers: {
          authorization: `Key ${env.FAL_KEY}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ file_name: fileName, content_type: contentType })
      }
    );
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || typeof data.upload_url !== "string" ||
        typeof data.file_url !== "string") {
      return json({
        ok: false,
        error: "FAL_UPLOAD_INIT_FAILED",
        provider_status: upstream.status
      }, 502, env);
    }
    return json({
      ok: true,
      upload_url: data.upload_url,
      file_url: data.file_url,
      headers: data.headers || {},
      instruction: "Envoyer ensuite les octets du fichier vers upload_url avec la méthode et les en-têtes fournis par fal.ai."
    }, 200, env);
  } catch {
    return json({ ok: false, error: "FAL_UPLOAD_NETWORK_ERROR" }, 502, env);
  }
}

async function separateAudio(request, env) {
  if (!env.FAL_KEY) {
    return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503, env);
  }

  let input;
  try { input = await readJson(request, 12000); }
  catch (e) { return json({ ok: false, error: e.message }, 400, env); }

  // Accept both names: file_url is returned by upload-url; audio_url is the
  // fal.ai model input field. This prevents a client/README naming mismatch.
  const audioUrl = input.audio_url || input.file_url;
  if (!isAllowedFalMediaUrl(audioUrl)) {
    return json({
      ok: false,
      error: "AUDIO_URL_MUST_BE_A_VALID_FAL_CDN_URL"
    }, 400, env);
  }

  const model = env.FAL_MODEL_ID || DEFAULT_MODEL;
  const selectedModel = typeof input.demucs_model === "string"
    ? input.demucs_model : "htdemucs_6s";
  const allowedModels = [
    "htdemucs", "htdemucs_ft", "htdemucs_6s", "hdemucs_mmi",
    "mdx", "mdx_extra", "mdx_q", "mdx_extra_q"
  ];
  if (!allowedModels.includes(selectedModel)) {
    return json({ ok: false, error: "INVALID_DEMUCS_MODEL" }, 400, env);
  }

  const requestedStems = Array.isArray(input.stems)
    ? input.stems.filter(x => STEMS.includes(x))
    : STEMS;
  if (!requestedStems.length) {
    return json({ ok: false, error: "NO_VALID_STEMS_SELECTED" }, 400, env);
  }

  try {
    // fal.ai Queue API: la réponse initiale peut être un job accepté,
    // pas encore le résultat audio. Le client doit ensuite interroger status.
    const upstream = await fetch(`https://queue.fal.run/${model}`, {
      method: "POST",
      headers: {
        authorization: `Key ${env.FAL_KEY}`,
        "content-type": "application/json",
        "X-Fal-Store-IO": "0"
      },
      body: JSON.stringify({
        audio_url: audioUrl,
        model: selectedModel,
        stems: requestedStems,
        shifts: Number.isInteger(input.shifts) ? Math.min(10, Math.max(1, input.shifts)) : 1,
        overlap: typeof input.overlap === "number"
          ? Math.min(1, Math.max(0, input.overlap)) : 0.25,
        output_format: input.output_format === "wav" ? "wav" : "mp3"
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return json({
        ok: false,
        error: "FAL_SEPARATION_SUBMISSION_FAILED",
        provider_status: upstream.status
      }, 502, env);
    }

    const stems = collectStems(result);
    if (Object.keys(stems).length) {
      return json({ ok: true, state: "completed", provider: "fal.ai", model, stems }, 200, env);
    }

    if (typeof result.request_id === "string" &&
        isAllowedFalQueueUrl(result.status_url) &&
        isAllowedFalQueueUrl(result.response_url)) {
      return json({
        ok: true,
        state: "queued",
        provider: "fal.ai",
        model,
        request_id: result.request_id,
        status_url: result.status_url,
        response_url: result.response_url,
        cancel_url: isAllowedFalQueueUrl(result.cancel_url) ? result.cancel_url : null
      }, 202, env);
    }

    return json({
      ok: false,
      error: "FAL_RESPONSE_UNRECOGNIZED",
      provider_status: upstream.status
    }, 502, env);
  } catch {
    return json({ ok: false, error: "FAL_SEPARATION_NETWORK_ERROR" }, 502, env);
  }
}

async function separationStatus(request, env) {
  if (!env.FAL_KEY) {
    return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503, env);
  }

  const url = new URL(request.url);
  const statusUrl = url.searchParams.get("status_url");
  const responseUrl = url.searchParams.get("response_url");
  const target = responseUrl || statusUrl;

  if (!target || !isAllowedFalQueueUrl(target)) {
    return json({ ok: false, error: "INVALID_FAL_QUEUE_URL" }, 400, env);
  }

  try {
    const upstream = await fetch(target, {
      headers: { authorization: `Key ${env.FAL_KEY}` }
    });
    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      return json({
        ok: false,
        error: "FAL_STATUS_REQUEST_FAILED",
        provider_status: upstream.status
      }, 502, env);
    }

    if (responseUrl) {
      const stems = collectStems(data);
      return Object.keys(stems).length
        ? json({ ok: true, state: "completed", stems }, 200, env)
        : json({ ok: true, state: "result_received", result: data }, 200, env);
    }

    const state = data.status || "unknown";
    return json({
      ok: true,
      state: state.toLowerCase(),
      status: data.status || null,
      request_id: data.request_id || null,
      queue_position: Number.isInteger(data.queue_position) ? data.queue_position : null
    }, 200, env);
  } catch {
    return json({ ok: false, error: "FAL_STATUS_NETWORK_ERROR" }, 502, env);
  }
}

function diagnostics(env) {
  const model = env.FAL_MODEL_ID || DEFAULT_MODEL;
  const checks = {
    falKeyPresent: Boolean(env.FAL_KEY),
    falModelConfigured: typeof model === "string" && model.length > 0,
    allowedOriginConfigured: Boolean(env.ALLOWED_ORIGIN),
    audioUploadRouteDeclared: true,
    audioSeparationRouteDeclared: true,
    audioStatusRouteDeclared: true
  };
  const warnings = [];
  if (!checks.falKeyPresent) warnings.push("Ajouter FAL_KEY comme secret Cloudflare Worker.");
  if (!checks.allowedOriginConfigured) warnings.push("ALLOWED_ORIGIN absent : les appels navigateur sont refusés (aucune origine CORS autorisée).");
  warnings.push("La présence de FAL_KEY ne prouve pas que l'authentification fal.ai est valide.");
  return {
    ok: checks.falKeyPresent && checks.falModelConfigured,
    service: "MELOVA RÉA ENGINE",
    diagnostic: "read-only",
    model,
    checks,
    warnings,
    secretsExposed: false,
    note: "Ce diagnostic vérifie la configuration locale et les routes déclarées. Il ne modifie aucun secret et ne lance aucun traitement payant."
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!originAllowed(request, env)) {
      return json({ ok: false, error: "ORIGIN_NOT_ALLOWED" }, 403, env);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const path = url.pathname.replace(/\/+$/, "") || "/";
    let response;

    if ((path === "/api/audio/upload-url" || path === "/api/audio/upload") &&
        request.method === "POST") {
      response = await uploadUrl(request, env);
    } else if ((path === "/api/audio/separate" || path === "/api/separate") &&
        request.method === "POST") {
      response = await separateAudio(request, env);
    } else if ((path === "/api/audio/separate/status" || path === "/api/separate/status") &&
        request.method === "GET") {
      response = await separationStatus(request, env);
    } else if (path === "/api/autoconfig/diagnostics" && request.method === "GET") {
      response = json(diagnostics(env), env.FAL_KEY ? 200 : 503, env);
    } else if (path === "/api/connection-tests" && request.method === "GET") {
      response = json({
        ok: true,
        service: "MELOVA RÉA ENGINE",
        diagnostic: "read-only",
        checks: {
          workerRuntime: "PASS",
          falKeyConfigured: Boolean(env.FAL_KEY) ? "CONFIGURED_NOT_AUTHENTICATED" : "NOT_CONFIGURED",
          falModelConfigured: Boolean(env.FAL_MODEL_ID || DEFAULT_MODEL),
          audioUploadRouteDeclared: true,
          audioSeparationRouteDeclared: true,
          audioStatusRouteDeclared: true
        },
        routes: ROUTES,
        secretsExposed: false,
        productionAuthorized: false,
        note: "La présence de FAL_KEY ne prouve pas que l’authentification fal.ai est valide. Aucun job fournisseur n’a été lancé."
      }, 200, env);
    } else if ((path === "/health" || path === "/api/health") && request.method === "GET") {
      response = json({ ok: true, service: "MELOVA RÉA ENGINE", api: API_VERSION }, 200, env);
    } else if (path === "/api/version" && request.method === "GET") {
      response = json({ ok: true, service: "MELOVA RÉA ENGINE", api: API_VERSION }, 200, env);
    } else if (path === "/api/engines/status" && request.method === "GET") {
      response = json({
        ok: Boolean(env.FAL_KEY),
        service: "MELOVA RÉA ENGINE",
        api: API_VERSION,
        routes: ROUTES,
        falKeyConfigured: Boolean(env.FAL_KEY),
        model: env.FAL_MODEL_ID || DEFAULT_MODEL,
        note: "La présence de FAL_KEY ne prouve pas à elle seule que l'authentification fournisseur est valide."
      }, env.FAL_KEY ? 200 : 503, env);
    } else {
      response = json({ ok: false, error: "NOT_FOUND" }, 404, env);
    }

    const headers = new Headers(response.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "no-referrer");
    headers.set("x-request-id", crypto.randomUUID());
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};
