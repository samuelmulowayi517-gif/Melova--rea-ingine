import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAudioBuffer,
  checkModuleRegistry,
  compareAudioMetrics,
  evaluateQualityGate,
  runQualityControl,
  QUALITY_CONTROL_STATUS as S
} from '../engines/quality-control/quality-control-engine.js';

test('required missing module blocks the quality gate', () => {
  const checks = checkModuleRegistry([{ id: 'clean', required: true, available: false }]);
  assert.equal(checks[0].status, S.FAIL);
  assert.equal(evaluateQualityGate(checks).releaseAllowed, false);
});

test('duplicate module identifiers are rejected', () => {
  const checks = checkModuleRegistry([{ id: 'dsp' }, { id: 'dsp' }]);
  assert.ok(checks.some(check => check.status === S.FAIL));
});

test('audio analysis calculates peak and RMS without uploading audio', () => {
  const channels = [new Float32Array([0, 0.5, -0.5, 1])];
  const buffer = { sampleRate: 48000, length: 4, numberOfChannels: 1, getChannelData: i => channels[i] };
  const metrics = analyzeAudioBuffer(buffer);
  assert.equal(metrics.duration, 4 / 48000);
  assert.equal(metrics.peak, 1);
  assert.ok(metrics.rms > 0.61 && metrics.rms < 0.62);
  assert.equal(metrics.clippedRatio, 0.25);
});

test('duration drift and clipping increase block validation', () => {
  const before = { duration: 10, sampleRate: 48000, channels: 2, peak: 0.8, rms: 0.2, clippedRatio: 0, silenceRatio: 0.1 };
  const after = { ...before, duration: 11, clippedRatio: 0.01 };
  const checks = compareAudioMetrics(before, after);
  assert.equal(checks.find(c => c.id === 'audio-duration').status, S.FAIL);
  assert.equal(checks.find(c => c.id === 'audio-clipping').status, S.FAIL);
});

test('read-only endpoint check never submits a POST request', async () => {
  const methods = [];
  const report = await runQualityControl({
    baseUrl: 'https://melova.test',
    endpoints: [{ id: 'version', path: '/api/version', critical: true }],
    fetchImpl: async (_url, init) => {
      methods.push(init.method);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
  });
  assert.deepEqual(methods, ['GET']);
  assert.equal(report.status, S.PASS);
  assert.equal(report.releaseAllowed, true);
});

test('critical route failure blocks release; optional protected route warns only', async () => {
  const report = await runQualityControl({
    baseUrl: 'https://melova.test',
    endpoints: [
      { id: 'version', path: '/api/version', critical: true },
      { id: 'readiness', path: '/api/engines/status', critical: false }
    ],
    fetchImpl: async url => new Response('{}', { status: url.endsWith('/api/version') ? 404 : 503 })
  });
  assert.equal(report.status, S.FAIL);
  assert.equal(report.releaseAllowed, false);
  assert.equal(report.warnings, 1);
});

test('secrets are not returned in diagnostic messages', async () => {
  const report = await runQualityControl({
    baseUrl: 'https://melova.test',
    endpoints: [{ id: 'probe', path: '/probe', critical: true }],
    fetchImpl: async () => { throw new Error('FAL_KEY=should-not-leak'); }
  });
  assert.doesNotMatch(JSON.stringify(report), /should-not-leak/);
});

test('plain HTTP external origins are rejected', async () => {
  const report = await runQualityControl({ baseUrl: 'http://example.com' });
  assert.equal(report.releaseAllowed, false);
  assert.equal(report.checks[0].status, S.FAIL);
});


test("gateway route is not certified ready when engine dependencies are missing", async () => {
  const report = await runQualityControl({
    baseUrl: "https://melova.test",
    endpoints: [{ id: "engine-status", path: "/api/engine/status", critical: false, expectJson: true }],
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ ok: true, gateway: "loaded", audioProcessing: "not_configured", fal: "not_configured", missingConfiguration: ["FAL_KEY"] })
    })
  });
  const check = report.checks.find(item => item.id === "route:engine-status");
  assert.equal(check.status, "WARN");
  assert.match(check.message, /configuration est absente/);
  assert.equal(JSON.stringify(report).includes("FAL_KEY="), false);
});
