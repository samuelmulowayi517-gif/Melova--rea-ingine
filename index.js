const VERSION = "V959";
const REQUIRED_ROUTES = ["/api/health", "/api/engine/status", "/api/engine/initialize", "/api/engine/diagnostics"];

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization" }
  });
}

function inspectEnvironment(env) {
  const configured = {
    audioProcessingService: Boolean(env.AUDIO_PROCESSING_URL),
    separationService: Boolean(env.SEPARATION_API_URL),
    falApiKey: Boolean(env.FAL_KEY)
  };
  const missing = Object.entries(configured).filter(([, value]) => !value).map(([key]) => key);
  return { configured, missing };
}

async function getStatus(env) {
  const config = inspectEnvironment(env);
  return {
    ok: true,
    product: "MELOVA REA ENGINE",
    packageVersion: VERSION,
    service: "gateway",
    gateway: "loaded",
    audioProcessing: config.configured.audioProcessingService ? "endpoint_configured_not_execution_verified" : "not_configured",
    separation: config.configured.separationService ? "endpoint_configured_not_execution_verified" : "not_configured",
    fal: config.configured.falApiKey ? "credential_present_not_execution_verified" : "not_configured",
    missingConfiguration: config.missing,
    note: "A configured URL or secret is not proof that an audio engine is operational. Run a real processing test to certify it."
  };
}

async function initialize(env) {
  const status = await getStatus(env);
  const checks = [
    { name: "worker_runtime", passed: true, detail: "Cloudflare Worker runtime is executing this request." },
    { name: "api_routes", passed: true, detail: REQUIRED_ROUTES.join(", ") },
    { name: "audio_processing_endpoint", passed: status.audioProcessing !== "not_configured", detail: status.audioProcessing },
    { name: "separation_endpoint", passed: status.separation !== "not_configured", detail: status.separation },
    { name: "fal_credential", passed: status.fal !== "not_configured", detail: status.fal }
  ];
  const ready = checks.every(c => c.passed);
  return {
    ok: ready,
    gatewayLoaded: true,
    initialized: ready,
    packageVersion: VERSION,
    state: ready ? "configuration_present_engine_execution_unverified" : "gateway_loaded_engine_initialization_blocked",
    checks,
    warning: "This bridge does not execute audio processing. Configured endpoints and credentials are presence checks only; endpoint reachability, provider authentication, model execution, and real audio input/output tests remain unverified."
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization" } });
    if (url.pathname === "/" || url.pathname === "/api/health") {
      return json({ ok: true, service: "MELOVA REA ENGINE bridge", version: VERSION, routes: REQUIRED_ROUTES });
    }
    if (url.pathname === "/api/engine/status" && request.method === "GET") return json(await getStatus(env));
    if (url.pathname === "/api/engine/diagnostics" && request.method === "GET") {
      const status = await getStatus(env);
      return json({ ...status, diagnostics: { routeCount: REQUIRED_ROUTES.length, routes: REQUIRED_ROUTES, environment: inspectEnvironment(env) } });
    }
    if (url.pathname === "/api/engine/initialize" && request.method === "POST") return json(await initialize(env));
    return json({ ok: false, error: "NOT_FOUND", path: url.pathname, availableRoutes: REQUIRED_ROUTES }, 404);
  }
};
