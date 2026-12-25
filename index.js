import { resolveConfig } from "./config.js";

const VERSION = "V958";
const REQUIRED_ROUTES = ["/api/health", "/api/engine/status", "/api/engine/initialize", "/api/engine/diagnostics"];

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization" }
  });
}

async function getStatus(env) {
  const config = resolveConfig(env);
  return {
    ok: true,
    product: "MELOVA REA ENGINE",
    packageVersion: VERSION,
    service: "gateway",
    gateway: "loaded",
    audioProcessing: config.invalid.includes("audioProcessingService") ? "invalid_configuration" : config.configured.audioProcessingService ? "endpoint_configured_not_execution_verified" : "not_configured",
    separation: config.invalid.includes("separationService") ? "invalid_configuration" : config.configured.separationService ? "endpoint_configured_not_execution_verified" : "not_configured",
    fal: config.invalid.includes("falApiKey") ? "invalid_configuration" : config.configured.falApiKey ? "credential_present_not_execution_verified" : "not_configured",
    mode: config.mode,
    missingConfiguration: config.missing,
    invalidConfiguration: config.invalid,
    note: "A configured URL or secret is not proof that an audio engine is operational. Run a real processing test to certify it."
  };
}

async function initialize(env) {
  const status = await getStatus(env);
  const checks = [
    { name: "worker_runtime", passed: true, detail: "Cloudflare Worker runtime is executing this request." },
    { name: "api_routes", passed: true, detail: REQUIRED_ROUTES.join(", ") },
    { name: "audio_processing_endpoint", passed: resolveConfig(env).configured.audioProcessingService, detail: status.audioProcessing },
    { name: "separation_endpoint", passed: resolveConfig(env).configured.separationService, detail: status.separation },
    { name: "fal_credential", passed: resolveConfig(env).configured.falApiKey, detail: status.fal }
  ];
  const ready = checks.every(c => c.passed);
  return {
    ok: ready,
    initialized: true,
    packageVersion: VERSION,
    state: ready ? "gateway_initialized_configuration_present" : "gateway_initialized_engines_not_verified",
    checks,
    warning: "No audio processing is claimed by this bridge. Endpoint reachability and real audio input/output tests are still required."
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
      return json({ ...status, diagnostics: { routeCount: REQUIRED_ROUTES.length, routes: REQUIRED_ROUTES, environment: resolveConfig(env) } });
    }
    if (url.pathname === "/api/engine/initialize" && request.method === "POST") return json(await initialize(env));
    return json({ ok: false, error: "NOT_FOUND", path: url.pathname, availableRoutes: REQUIRED_ROUTES }, 404);
  }
};
