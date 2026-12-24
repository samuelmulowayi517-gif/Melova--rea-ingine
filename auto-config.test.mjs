import test from "node:test";
import assert from "node:assert/strict";
import { detectRuntime, runAutoConfig, validateProcessorRegistry, AUTO_CONFIG_ENGINE_VERSION } from "../engines/auto-config/auto-config-engine.js";

function fakeDocument(ids) { return { getElementById: id => ids.includes(id) ? ({ id }) : null }; }

test("AUTO CONFIG exposes a versioned engine", () => {
  assert.equal(AUTO_CONFIG_ENGINE_VERSION, "1.6.0");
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


test("processor registry validates dependencies and detects missing dependencies", () => {
  const good = validateProcessorRegistry([
    { id: "core", required: true, enabled: true, available: true },
    { id: "dsp", required: true, enabled: true, available: true, dependencies: ["core"] }
  ]);
  assert.ok(good.some(item => item.id === "dependency:dsp:core" && item.status === "PASS"));
  const bad = validateProcessorRegistry([{ id: "dsp", required: true, enabled: true, available: true, dependencies: ["core"] }]);
  assert.ok(bad.some(item => item.id === "dependency:dsp:core" && item.status === "FAIL"));
});

test("preproduction report never authorizes production deployment", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const report = await runAutoConfig({ baseUrl: "https://melova.test", documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile"]), windowRef: { isSecureContext: true, fetch: fetchImpl, AudioContext: function () {}, MELOVA_PROCESSOR_REGISTRY: [{ id: "core", required: true, enabled: true, available: true }] }, fetchImpl });
  assert.equal(report.deploymentDecision, "PREPRODUCTION_ONLY");
  assert.equal(report.productionDeploymentAuthorized, false);
});

test("processor registry validation warns when a processor is unavailable", () => {
  const checks = validateProcessorRegistry([
    { id: "CORE", required: true, enabled: true, available: true, dependencies: [], verification: { codePresence: "present", configuration: "declared", connectivity: "not_tested", functional: "not_certified" } },
    { id: "DSP", required: false, enabled: false, available: false, dependencies: ["CORE"], verification: { codePresence: "planned", configuration: "not_configured", connectivity: "not_tested", functional: "not_tested" } }
  ]);
  assert.ok(checks.some(c => c.id === "processor:DSP" && c.status === "WARN"));
  assert.ok(checks.some(c => c.id === "evidence:DSP:functional" && c.status === "WARN"));
});

test("processor registry validation detects missing dependencies and cycles", () => {
  const checks = validateProcessorRegistry([
    { id: "A", required: true, enabled: true, available: true, dependencies: ["B"], verification: {} },
    { id: "B", required: true, enabled: true, available: true, dependencies: ["A"], verification: {} },
    { id: "C", required: false, enabled: true, available: true, dependencies: ["MISSING"], verification: {} }
  ]);
  assert.ok(checks.some(c => c.id === "dependency-cycle:A" && c.status === "FAIL"));
  assert.ok(checks.some(c => c.id === "dependency:C:MISSING" && c.status === "WARN"));
});


test("AUTO CONFIG verifies the central instrument library through a read-only list call", async () => {
  let reads = 0;
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const win = {
    isSecureContext: true, fetch: fetchImpl, AudioContext: function () {},
    MELOVA_PROCESSOR_REGISTRY: [],
    MelovaInstrumentLibrary: { list: async () => { reads++; return [{ id: "sample-1" }, { id: "sample-2" }]; } }
  };
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "melovaInstrumentLibrary", "milList"]),
    windowRef: win, fetchImpl
  });
  const check = report.checks.find(c => c.id === "instrument-library:read");
  assert.equal(reads, 1);
  assert.equal(check.status, "PASS");
  assert.equal(check.details.sampleCount, 2);
  assert.equal(check.details.readOnly, true);
});

test("AUTO CONFIG blocks when the central instrument library API is unavailable", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "melovaInstrumentLibrary", "milList"]),
    windowRef: { isSecureContext: true, fetch: fetchImpl, AudioContext: function () {} },
    fetchImpl
  });
  assert.equal(report.checks.find(c => c.id === "instrument-library:read").status, "FAIL");
  assert.equal(report.releaseAllowed, false);
});


test("AUTO CONFIG warns when the central audio engine is loaded but awaits a user gesture", () => {
  const result = detectRuntime({
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile"]),
    windowRef: {
      isSecureContext: true,
      fetch,
      AudioContext: function () {},
      MELOVA_ENGINE: { state: "idle", context: null, init() {} }
    }
  });
  assert.equal(result.centralAudioEngine.present, true);
  assert.equal(result.centralAudioEngine.hasInitializer, true);
  assert.equal(result.centralAudioEngine.state, "idle");
  assert.ok(result.interventions.some(message => message.includes("user gesture")));
});

test("AUTO CONFIG recognizes a running central audio engine", () => {
  const result = detectRuntime({
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile"]),
    windowRef: {
      isSecureContext: true,
      fetch,
      AudioContext: function () {},
      MELOVA_ENGINE: { state: "ready", context: { state: "running" }, init() {} }
    }
  });
  assert.equal(result.centralAudioEngine.state, "ready");
  assert.equal(result.centralAudioEngine.contextState, "running");
  assert.equal(result.interventions.some(message => message.includes("user gesture")), false);
});


test("AUTO CONFIG probes the separate MELOVA REA Worker using GET-only health routes", async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || "GET" });
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) };
  };
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    reaWorkerUrl: "https://melova-rea.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "melovaInstrumentLibrary", "milList"]),
    windowRef: {
      isSecureContext: true, fetch: fetchImpl, AudioContext: function () {},
      MelovaInstrumentLibrary: { list: async () => [] },
      MELOVA_ENGINE: { state: "ready", context: { state: "running" }, init() {} }
    },
    fetchImpl
  });
  assert.ok(calls.some(call => call.url === "https://melova-rea.test/health"));
  assert.ok(calls.some(call => call.url === "https://melova-rea.test/api/version"));
  assert.ok(calls.some(call => call.url === "https://melova-rea.test/api/engines/status"));
  assert.ok(calls.every(call => call.method === "GET"));
  assert.ok(report.checks.some(check => check.id === "rea-worker:route:rea-health" && check.status === "PASS"));
});

test("AUTO CONFIG explicitly marks the RÉA Worker as not tested when its URL is absent", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "melovaInstrumentLibrary", "milList"]),
    windowRef: {
      isSecureContext: true, fetch: fetchImpl, AudioContext: function () {},
      MelovaInstrumentLibrary: { list: async () => [] },
      MELOVA_ENGINE: { state: "ready", context: { state: "running" }, init() {} }
    },
    fetchImpl
  });
  assert.ok(report.checks.some(check => check.id === "rea-worker:url" && check.status === "WARN"));
});


test("AUTO CONFIG includes treatment execution results and keeps real-media-only functions pending", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ok: true }) });
  const win = {
    isSecureContext: true, fetch: fetchImpl, AudioContext: function () {},
    MELOVA_ENGINE: {
      state: "ready", context: { state: "running" },
      runAudioSelfTest: async () => ({ status: "PASS", checks: [{ id: "offline", status: "PASS", message: "render ok" }] }),
      runTreatmentCertification: async () => ({
        status: "WARN", message: "2 synthetic checks passed; 2 real-media tests pending.",
        treatments: [
          { id: "speed", status: "PASS", message: "speed path passed" },
          { id: "mastering", status: "PASS", message: "mastering path passed" },
          { id: "clean", status: "PENDING_REAL_MEDIA", message: "real voice sample required" },
          { id: "separation", status: "PENDING_MODEL_AND_REAL_MEDIA", message: "model and real audio required" }
        ]
      })
    },
    MelovaInstrumentLibrary: { list: async () => [] }
  };
  const report = await runAutoConfig({
    baseUrl: "https://melova.test",
    documentRef: fakeDocument(["hubRunAutoConfig", "melovaQcRun", "engineSpeed", "originalFile", "cleanAudioFile", "separationFile", "masterInputFile"]),
    windowRef: win, fetchImpl
  });
  assert.equal(report.checks.find(c => c.id === "audio-treatment-suite").status, "WARN");
  assert.equal(report.checks.find(c => c.id === "audio-treatment:speed").status, "PASS");
  assert.equal(report.checks.find(c => c.id === "audio-treatment:clean").status, "WARN");
  assert.equal(report.checks.find(c => c.id === "audio-treatment:clean").details.status, "PENDING_REAL_MEDIA");
  assert.equal(report.checks.find(c => c.id === "audio-treatment:separation").status, "WARN");
  assert.equal(report.checks.find(c => c.id === "audio-treatment:separation").details.status, "PENDING_MODEL_AND_REAL_MEDIA");
});
