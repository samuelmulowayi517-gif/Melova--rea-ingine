import test from "node:test";
import assert from "node:assert/strict";
import { detectRuntime, runAutoConfig, AUTO_CONFIG_ENGINE_VERSION } from "../engines/auto-config/auto-config-engine.js";

function fakeDocument(ids) { return { getElementById: id => ids.includes(id) ? ({ id }) : null }; }

test("AUTO CONFIG exposes a versioned engine", () => {
  assert.equal(AUTO_CONFIG_ENGINE_VERSION, "1.0.0");
});

test("runtime discovery detects present and missing interfaces", () => {
  const result = detectRuntime({ documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile"]), windowRef: { isSecureContext: true, fetch, AudioContext: function () {} } });
  assert.equal(result.modules.find(m => m.id === "auto-config").available, true);
  assert.equal(result.modules.find(m => m.id === "separation-ui").available, false);
  assert.equal(result.limits.maxFileSizeBytes, 90 * 1024 * 1024);
  assert.equal(result.limits.maxDurationSeconds, 900);
});

test("audit checks routes and engine assets without secret access", async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || "GET" });
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) };
  };
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "cleanAudioFile", "separationFile", "reaFilmProduction", "melovaServicesCard"]),
    windowRef: { isSecureContext: true, fetch: fetchImpl, AudioContext: function () {} },
    fetchImpl
  });
  assert.equal(report.engine, "MELOVA AUTO CONFIG ENGINE");
  assert.ok(report.checks.some(c => c.id === "route:autoconfig-diagnostics"));
  assert.ok(report.checks.some(c => c.id === "asset:auto-config"));
  assert.ok(calls.every(c => c.method === "GET"));
  assert.ok(report.forbiddenAutomaticActions.some(x => x.includes("FAL_KEY")));
  assert.equal(JSON.stringify(report).includes("FAL_KEY="), false);
});

test("missing critical interface blocks release", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const report = await runAutoConfig({ baseUrl: "https://melova.test", documentRef: fakeDocument([]), windowRef: { isSecureContext: true, fetch: fetchImpl, AudioContext: function () {} }, fetchImpl });
  assert.equal(report.status, "FAIL");
  assert.equal(report.releaseAllowed, false);
});
