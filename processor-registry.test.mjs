import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../processor-registry.js", import.meta.url), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const registry = context.window.MELOVA_PROCESSOR_REGISTRY;

test("registry V2 is exposed and frozen", () => {
  assert.ok(Array.isArray(registry));
  assert.equal(context.window.MELOVA_PROCESSOR_REGISTRY_VERSION, "2.2.0");
  assert.equal(Object.isFrozen(registry), true);
});
test("processor IDs are unique and dependencies are declared", () => {
  const ids = new Set(registry.map(item => item.id));
  assert.equal(ids.size, registry.length);
  for (const item of registry) for (const dep of item.dependencies) assert.ok(ids.has(dep), `${item.id} missing ${dep}`);
});
test("each processor has four verification levels", () => {
  for (const item of registry) for (const key of ["codePresence", "configuration", "connectivity", "functional"]) assert.equal(typeof item.verification[key], "string");
});
test("REA remains disabled and unverified until Worker checks are completed", () => {
  const rea = registry.find(item => item.id === "REA_ENGINE");
  assert.ok(rea); assert.equal(rea.enabled, false); assert.equal(rea.available, false);
  assert.equal(rea.deployment.workerDeploymentVerified, false);
  assert.equal(rea.verification.connectivity, "not_tested_worker_url_not_provided");
  assert.equal(rea.verification.functional, "not_tested_no_live_fal_job_submitted");
  assert.ok(rea.routes.some(route => route.path === "/api/audio/separate" && route.method === "POST"));
});
test("registry does not contain credentials", () => {
  assert.doesNotMatch(source, /FAL_KEY\s*[:=]\s*[^\s,;]+/i);
  assert.doesNotMatch(source, /sk-[A-Za-z0-9]{16,}/);
});
test("Progression 30 loads registry V2 before AUTO CONFIG", () => {
  const html = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const registryPos = html.indexOf("MELOVA_PROCESSOR_REGISTRY_V2/processor-registry.js");
  const autoPos = html.indexOf("MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js");
  assert.ok(registryPos >= 0); assert.ok(autoPos > registryPos);
});

test("registry governance stays preproduction-only and never certifies production", () => {
  assert.equal(context.window.MELOVA_PROCESSOR_REGISTRY_SUMMARY.productionAuthorized, false);
  assert.equal(context.window.MELOVA_PROCESSOR_REGISTRY_SUMMARY.governance.mode, "PREPRODUCTION_ONLY");
  for (const item of registry) {
    assert.equal(item.lifecycle.operationalCertified, false);
    assert.equal(item.lifecycle.productionAuthorized, false);
  }
});

test("separation engine declares independent local and remote paths without production certification", () => {
  const separation = registry.find(item => item.id === "SEPARATION_ENGINE");
  assert.ok(separation);
  assert.equal(separation.enabled, true);
  assert.equal(separation.available, true);
  assert.equal(separation.executionPaths.local.entry, "/separation-offline/index.html");
  assert.equal(separation.executionPaths.local.requiredCachedAssets, 7);
  assert.equal(separation.executionPaths.local.modelIncludedInZip, false);
  assert.equal(separation.executionPaths.remote.route, "POST /api/audio/separate");
  assert.equal(separation.verification.functional, "not_tested_no_real_audio_separation_confirmed");
  assert.equal(separation.lifecycle.productionAuthorized, false);
});
