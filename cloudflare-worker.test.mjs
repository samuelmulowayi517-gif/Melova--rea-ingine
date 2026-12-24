import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

const assets = {
  fetch: async request => new Response(`STATIC:${new URL(request.url).pathname}`, {
    status: 200,
    headers: { "content-type": "text/plain" }
  })
};

async function call(path, method = "GET") {
  return worker.fetch(new Request(`https://melova.test${path}`, { method }), { ASSETS: assets });
}

test("health endpoint returns read-only JSON", async () => {
  const response = await call("/api/health");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.status, "API_READY");
  assert.equal(body.secretsRead, false);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});

test("version endpoint reports V957", async () => {
  const response = await call("/api/version");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.version, "V957");
  assert.equal(body.apiVersion, "1.1.0");
});

test("engine status does not claim functional certification", async () => {
  const response = await call("/api/engines/status");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.productionAuthorized, false);
  assert.ok(body.engines.some(item => item.status === "DECLARATION_ONLY_NOT_FUNCTIONAL_CERTIFICATION"));
});

test("autoconfig endpoint confirms the API only", async () => {
  const response = await call("/api/autoconfig/diagnostics");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.checks.apiRoute, "PASS");
  assert.equal(body.checks.processorExecution, "NOT_PERFORMED");
  assert.equal(body.checks.productionDeployment, "NOT_AUTHORIZED");
});

test("API endpoints reject non-GET methods", async () => {
  for (const path of ["/api/health", "/api/version", "/api/engines/status", "/api/autoconfig/diagnostics"]) {
    const response = await call(path, "POST");
    assert.equal(response.status, 405);
    assert.equal((await response.json()).error, "METHOD_NOT_ALLOWED");
  }
});

test("unknown API routes return JSON 404 instead of the application HTML", async () => {
  const response = await call("/api/not-a-route");
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "API_ROUTE_NOT_FOUND");
});

test("non-API requests are forwarded to the Pages static asset binding", async () => {
  const response = await call("/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /^STATIC:/);
});

test("worker never exposes environment bindings in API responses", async () => {
  const response = await worker.fetch(new Request("https://melova.test/api/health"), {
    ASSETS: assets,
    FAL_KEY: "test-secret-value",
    ADMIN_TOKEN: "test-admin-value"
  });
  const body = await response.text();
  assert.equal(body.includes("test-secret-value"), false);
  assert.equal(body.includes("test-admin-value"), false);
});
