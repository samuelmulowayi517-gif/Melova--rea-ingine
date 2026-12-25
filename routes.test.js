import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {};
const req = (path, method = "GET") => new Request(`https://example.test${path}`, { method });

test("health route is live", async () => {
  const response = await worker.fetch(req("/api/health"), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});

test("status route reports missing services honestly", async () => {
  const response = await worker.fetch(req("/api/engine/status"), env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.gateway, "loaded");
  assert.equal(body.audioProcessing, "not_configured");
});

test("initialize route does not falsely certify missing engines", async () => {
  const response = await worker.fetch(req("/api/engine/initialize", "POST"), env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.gatewayLoaded, true);
  assert.equal(body.initialized, false);
  assert.equal(body.ok, false);
  assert.equal(body.state, "gateway_loaded_engine_initialization_blocked");
});

test("unknown routes return structured 404", async () => {
  const response = await worker.fetch(req("/api/unknown"), env);
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "NOT_FOUND");
});

test("configured values are reported as present, not execution-verified", async () => {
  const configuredEnv = {
    AUDIO_PROCESSING_URL: "https://audio.example.test/process",
    SEPARATION_API_URL: "https://separation.example.test/process",
    FAL_KEY: "test-secret"
  };
  const response = await worker.fetch(req("/api/engine/status"), configuredEnv);
  const body = await response.json();
  assert.equal(body.audioProcessing, "endpoint_configured_not_execution_verified");
  assert.equal(body.separation, "endpoint_configured_not_execution_verified");
  assert.equal(body.fal, "credential_present_not_execution_verified");
});
