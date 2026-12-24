/**
 * MELOVA PROGRESSION 30 — Cloudflare Pages Advanced Mode Worker
 * Provides the diagnostic API routes for dashboard Direct Upload deployments.
 * All diagnostics are GET-only and read-only. Secrets are never accessed.
 * Static files are served through the Pages ASSETS binding.
 */
function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-content-type-options": "nosniff"
    }
  });
}

function methodNotAllowed() {
  return json({
    ok: false,
    error: "METHOD_NOT_ALLOWED",
    message: "Cette route accepte uniquement GET."
  }, 405);
}

function apiResponse(path, request) {
  if (request.method !== "GET") return methodNotAllowed();
  const timestamp = new Date().toISOString();

  if (path === "/api/health") {
    return json({
      ok: true,
      service: "MELOVA PROGRESSION 30 API",
      status: "API_READY",
      mode: "READ_ONLY_DIAGNOSTICS",
      timestamp,
      secretsRead: false
    });
  }

  if (path === "/api/version") {
    return json({
      ok: true,
      application: "MELOVA PROGRESSION 30",
      version: "V955",
      apiVersion: "1.0.1",
      deployment: "CLOUDFLARE_PAGES_ADVANCED_MODE_WORKER",
      timestamp
    });
  }

  if (path === "/api/engines/status") {
    return json({
      ok: true,
      service: "MELOVA ENGINE STATUS API",
      status: "API_READY",
      engines: [
        { id: "AUTO_CONFIG_ENGINE", label: "MELOVA AUTO CONFIG ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
        { id: "QUALITY_CONTROL_ENGINE", label: "MELOVA QUALITY CONTROL ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
        { id: "CONNECTION_TEST_ENGINE", label: "MELOVA CONNECTION TEST ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
        { id: "PROCESSOR_REGISTRY", label: "MELOVA PROCESSOR REGISTRY", status: "DECLARATION_ONLY_NOT_FUNCTIONAL_CERTIFICATION" }
      ],
      note: "Cette route confirme la disponibilité de l’API, pas le chargement ni le fonctionnement des moteurs dans le navigateur.",
      productionAuthorized: false,
      secretsRead: false,
      timestamp
    });
  }

  if (path === "/api/autoconfig/diagnostics") {
    const url = new URL(request.url);
    return json({
      ok: true,
      service: "MELOVA AUTO CONFIG API",
      apiStatus: "API_READY",
      diagnosticMode: "READ_ONLY",
      applicationOrigin: url.origin,
      checks: {
        apiRoute: "PASS",
        secretAccess: "NOT_PERFORMED",
        cloudflareBindingsMutation: "NOT_PERFORMED",
        processorExecution: "NOT_PERFORMED",
        productionDeployment: "NOT_AUTHORIZED"
      },
      nextStep: "Le navigateur doit encore charger le module AUTO CONFIG et exécuter ses contrôles locaux.",
      timestamp
    });
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const response = apiResponse(url.pathname, request);
      if (response) return response;
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }
    return new Response("MELOVA: binding ASSETS indisponible.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
