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
  assert.equal(body.initialized, true);
  assert.equal(body.ok, false);
});

test("unknown routes return structured 404", async () => {
  const response = await worker.fetch(req("/api/unknown"), env);
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "NOT_FOUND");
});
