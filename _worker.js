/**
 * MELOVA PROGRESSION 30 — Cloudflare Pages Advanced Mode API
 * Read-only endpoints. No secrets are accessed and no provider jobs are submitted.
 */
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store, max-age=0",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: JSON_HEADERS
  });
}

function methodNotAllowed() {
  return json({
    ok: false,
    error: "METHOD_NOT_ALLOWED",
    message: "This endpoint accepts GET requests only."
  }, 405);
}

function handleApi(request, url) {
  if (request.method !== "GET") return methodNotAllowed();

  switch (url.pathname) {
    case "/api/health":
      return json({
        ok: true,
        service: "MELOVA PROGRESSION 30 API",
        status: "API_READY",
        mode: "READ_ONLY_DIAGNOSTICS",
        timestamp: new Date().toISOString(),
        secretsRead: false
      });

    case "/api/version":
      return json({
        ok: true,
        application: "MELOVA PROGRESSION 30",
        version: "V955",
        apiVersion: "1.1.0",
        deployment: "CLOUDFLARE_PAGES_ADVANCED_MODE",
        timestamp: new Date().toISOString()
      });

    case "/api/engines/status":
      return json({
        ok: true,
        service: "MELOVA ENGINE STATUS API",
        status: "API_READY",
        engines: [
          { id: "AUTO_CONFIG_ENGINE", label: "MELOVA AUTO CONFIG ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
          { id: "QUALITY_CONTROL_ENGINE", label: "MELOVA QUALITY CONTROL ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
          { id: "CONNECTION_TEST_ENGINE", label: "MELOVA CONNECTION TEST ENGINE", status: "CLIENT_MODULE_REQUIRES_RUNTIME_CHECK" },
          { id: "PROCESSOR_REGISTRY", label: "MELOVA PROCESSOR REGISTRY", status: "DECLARATION_ONLY_NOT_FUNCTIONAL_CERTIFICATION" },
          { id: "MELOVA_ENGINE", label: "MELOVA ENGINE", status: "BROWSER_RUNTIME_CHECK_REQUIRED" }
        ],
        note: "This endpoint confirms API availability only. It does not certify browser module loading, audio initialization, provider authentication, or audio processing.",
        productionAuthorized: false,
        secretsRead: false,
        timestamp: new Date().toISOString()
      });

    case "/api/autoconfig/diagnostics":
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
          audioProcessing: "NOT_PERFORMED",
          productionDeployment: "NOT_AUTHORIZED"
        },
        nextStep: "The browser must load the client engines and run the local runtime checks.",
        timestamp: new Date().toISOString()
      });

    default:
      return json({
        ok: false,
        error: "API_ROUTE_NOT_FOUND",
        message: "The requested API route does not exist."
      }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, url);
    }
    return env.ASSETS.fetch(request);
  }
};
