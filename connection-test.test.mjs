import test from "node:test";
import assert from "node:assert/strict";
import { PROCESSOR_TARGETS, testProcessorConnections, testWorkerConnections } from "../engines/connection-test/connection-test-engine.js";

const registry = PROCESSOR_TARGETS.map(item => ({
  id: item.id, enabled: true, available: true, status: "integrated_local"
}));

test("exactly 12 strategic processors are covered", () => {
  assert.equal(PROCESSOR_TARGETS.length, 12);
  assert.equal(new Set(PROCESSOR_TARGETS.map(x => x.id)).size, 12);
});

test("only real asset GET responses can pass a processor connection", async () => {
  const calls = [];
  const report = await testProcessorConnections({
    registry, baseUrl: "https://melova.example",
    fetchImpl: async (url, options) => {
      calls.push({ url, method: options.method });
      return new Response("", { status: 200 });
    }
  });
  assert.equal(report.summary.total, 12);
  assert.equal(report.summary.passed, 3);
  assert.equal(report.summary.notTested, 9);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(x => x.method === "GET"));
  assert.ok(calls.some(x => x.url.endsWith("/separation-offline/index.html")));
  assert.equal(report.productionAuthorized, false);
});

test("planned processors remain NOT_TESTED even if declared", async () => {
  const planned = registry.map(x => x.id === "DSP_ENGINE" ? { ...x, status: "planned", enabled: false, available: false } : x);
  const report = await testProcessorConnections({
    registry: planned, baseUrl: "https://melova.example",
    fetchImpl: async () => new Response("", { status: 200 })
  });
  assert.equal(report.results.find(x => x.id === "DSP_ENGINE").status, "NOT_TESTED");
});

test("worker URL missing means no remote route is claimed as passed", async () => {
  const report = await testWorkerConnections({ workerUrl: "" });
  assert.equal(report.status, "NOT_TESTED");
  assert.equal(report.routes.length, 0);
});

test("worker probes use GET only and preserve 503 as BLOCKED", async () => {
  const calls = [];
  const report = await testWorkerConnections({
    workerUrl: "https://rea.example",
    fetchImpl: async (url, options) => {
      calls.push(options.method);
      return new Response("{}", { status: url.endsWith("/api/engines/status") ? 503 : 200 });
    }
  });
  assert.equal(report.routes.length, 5);
  assert.equal(report.summary.passed, 4);
  assert.equal(report.summary.blocked, 1);
  assert.ok(calls.every(method => method === "GET"));
  assert.equal(report.secretsExposed, false);
});
