/**
 * MELOVA AUTO CONFIG ENGINE — V1.2.0
 * Read-only preproduction discovery, dependency validation and safe planning. Never reads secrets,
 * writes Worker bindings, changes routes, or submits provider jobs.
 */
import { runQualityControl, checkModuleRegistry, evaluateQualityGate } from "../../../MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js";

export const AUTO_CONFIG_ENGINE_VERSION = "1.6.0";

const MODULES = Object.freeze([
  { id: "auto-config", label: "AUTO CONFIG ENGINE", required: true, elementIds: ["hubRunAutoConfig"], assetPaths: ["/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js"] },
  { id: "quality-control", label: "QUALITY CONTROL ENGINE", required: true, elementIds: ["melovaQcRun"], assetPaths: ["/MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js"] },
  { id: "studio-ui", label: "STUDIO", required: true, elementIds: ["engineSpeed", "originalFile"] },
  { id: "clean-ui", label: "CLEAN", required: false, elementIds: ["cleanAudioFile", "cleanFile"] },
  { id: "separation-ui", label: "SEPARATION", required: false, elementIds: ["separationFile", "separateAudioFile"] },
  { id: "rea-ui", label: "RÉA", required: false, elementIds: ["reaFilmProduction"] },
  { id: "services-ui", label: "SERVICES", required: false, elementIds: ["melovaServicesCard"] },
  { id: "instrument-library", label: "INSTRUMENT LIBRARY", required: true, elementIds: ["melovaInstrumentLibrary", "milList"] }
]);


/** Validate a declared processor dependency graph without executing processors. */
export function validateProcessorRegistry(registry) {
  if (!Array.isArray(registry)) return [{ id: "processor-registry", status: "WARN", message: "Processor registry is not declared; processor connectivity cannot be confirmed." }];
  const checks = [];
  const byId = new Map();
  for (const item of registry) {
    const id = typeof item?.id === "string" ? item.id.trim() : "";
    if (!id) { checks.push({ id: "processor-id", status: "FAIL", message: "A processor is missing a valid identifier." }); continue; }
    if (byId.has(id)) { checks.push({ id: `processor:${id}`, status: "FAIL", message: "Duplicate processor identifier." }); continue; }
    byId.set(id, item);
  }

  // Validate dependencies and distinguish declaration from actual operational proof.
  for (const [id, item] of byId) {
    const dependencies = Array.isArray(item.dependencies) ? item.dependencies : [];
    if (!Array.isArray(item.dependencies)) checks.push({ id: `dependencies:${id}`, status: "FAIL", message: `The dependency list for ${id} is invalid.` });
    if (new Set(dependencies).size !== dependencies.length) checks.push({ id: `dependencies:${id}`, status: "FAIL", message: `Duplicate dependency declared for ${id}.` });
    for (const dependency of dependencies) {
      const target = byId.get(dependency);
      if (!target) checks.push({ id: `dependency:${id}:${dependency}`, status: item.required ? "FAIL" : "WARN", message: `Dependency ${dependency} is missing for ${id}.` });
      else if (target.enabled === false || target.available === false) checks.push({ id: `dependency:${id}:${dependency}`, status: item.required ? "FAIL" : "WARN", message: `Dependency ${dependency} is unavailable for ${id}.` });
      else checks.push({ id: `dependency:${id}:${dependency}`, status: "PASS", message: `Dependency ${dependency} is declared available for ${id}.` });
    }
    if (item.required && (item.enabled === false || item.available === false)) checks.push({ id: `processor:${id}`, status: "FAIL", message: `Required processor ${id} is disabled or unavailable.` });
    else if (item.enabled === false || item.available === false) checks.push({ id: `processor:${id}`, status: "WARN", message: `Processor ${id} is unavailable; no operational capability is certified.` });
    else checks.push({ id: `processor:${id}`, status: "PASS", message: `Processor ${id} declaration is consistent; this is not functional certification.` });

    const verification = item.verification || {};
    for (const stage of ["codePresence", "configuration", "connectivity", "functional"]) {
      if (typeof verification[stage] !== "string" || !verification[stage].trim()) {
        checks.push({ id: `evidence:${id}:${stage}`, status: "WARN", message: `${stage} evidence is missing for ${id}.` });
      } else if (/not_tested|not_certified|not_confirmed|requires_|unverified|planned/i.test(verification[stage])) {
        checks.push({ id: `evidence:${id}:${stage}`, status: "WARN", message: `${stage} stage is not certified for ${id}.` });
      }
    }
  }

  // Detect dependency cycles (including self-dependencies).
  const visiting = new Set(), visited = new Set();
  function visit(id, chain = []) {
    if (visiting.has(id)) {
      checks.push({ id: `dependency-cycle:${id}`, status: "FAIL", message: `Dependency cycle detected: ${[...chain, id].join(" -> ")}.` });
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of (Array.isArray(byId.get(id)?.dependencies) ? byId.get(id).dependencies : [])) if (byId.has(dep)) visit(dep, [...chain, id]);
    visiting.delete(id); visited.add(id);
  }
  for (const id of byId.keys()) visit(id);

  if (!checks.length) checks.push({ id: "processor-registry", status: "WARN", message: "No processors are declared in the registry." });
  return checks;
}

function safeText(value) {
  return String(value ?? "").replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]").slice(0, 220);
}

export function detectRuntime({ documentRef = globalThis.document, windowRef = globalThis.window } = {}) {
  const modules = MODULES.map(spec => {
    const foundIds = spec.elementIds.filter(id => !!documentRef?.getElementById?.(id));
    const available = spec.elementIds.length ? foundIds.length > 0 : true;
    return { id: spec.id, label: spec.label, required: spec.required, available, enabled: true, foundIds };
  });
  const limits = {
    maxFileSizeBytes: 90 * 1024 * 1024,
    maxDurationSeconds: 900,
    secureContext: windowRef?.isSecureContext === true,
    fetchAvailable: typeof windowRef?.fetch === "function" || typeof globalThis.fetch === "function",
    webAudioAvailable: !!(windowRef?.AudioContext || windowRef?.webkitAudioContext)
  };
  const audioEngine = windowRef?.MELOVA_ENGINE;
  const centralAudioEngine = {
    present: !!audioEngine,
    hasInitializer: typeof audioEngine?.init === "function",
    state: typeof audioEngine?.state === "string" ? audioEngine.state : "unknown",
    contextState: typeof audioEngine?.context?.state === "string" ? audioEngine.context.state : "unavailable"
  };
  const interventions = [];
  if (!centralAudioEngine.present || !centralAudioEngine.hasInitializer) {
    interventions.push("The central MELOVA ENGINE runtime is missing or has no initializer.");
  } else if (centralAudioEngine.state !== "ready" || centralAudioEngine.contextState !== "running") {
    interventions.push("MELOVA ENGINE is loaded but not initialized. Use the audio initialization button; browser audio requires a user gesture.");
  }
  if (!limits.secureContext) interventions.push("Use HTTPS to enable secure browser features.");
  if (!limits.fetchAvailable) interventions.push("Fetch API is unavailable; check browser compatibility.");
  if (!limits.webAudioAvailable) interventions.push("Web Audio API is unavailable; local audio analysis cannot start.");
  return { modules, limits, centralAudioEngine, interventions };
}

/**
 * Runs a safe audit. Endpoint checks are GET-only through QUALITY CONTROL.
 * Asset checks use GET and only verify that the module files are served.
 */
export async function runAutoConfig(options = {}) {
  const startedAt = new Date().toISOString();
  const runtime = detectRuntime({ documentRef: options.documentRef, windowRef: options.windowRef });
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const checks = [...checkModuleRegistry(runtime.modules.map(({ id, required, available, enabled }) => ({ id, required, available, enabled })))];
  checks.push(...validateProcessorRegistry(options.processorRegistry ?? options.windowRef?.MELOVA_PROCESSOR_REGISTRY));

  const audioEngine = runtime.centralAudioEngine;
  if (!audioEngine.present || !audioEngine.hasInitializer) {
    checks.push({ id: "central-audio-engine", status: "FAIL", message: "The central MELOVA ENGINE runtime or its initializer is missing." });
  } else if (audioEngine.state === "ready" && audioEngine.contextState === "running") {
    checks.push({ id: "central-audio-engine", status: "PASS", message: "The central MELOVA ENGINE is initialized and its audio context is running.", details: audioEngine });
  } else {
    checks.push({ id: "central-audio-engine", status: "WARN", message: "The central MELOVA ENGINE is loaded but awaits explicit user initialization. This is required by browser audio security policies.", details: audioEngine });
  }

  // Execute a local synthetic audio-processing self-test only after the user has initialized
  // the central AudioContext. This never uploads media or starts a paid provider job.
  if (audioEngine.present && audioEngine.state === "ready" && audioEngine.contextState === "running") {
    const engine = options.windowRef?.MELOVA_ENGINE;
    if (typeof engine?.runAudioSelfTest === "function") {
      try {
        const audioTest = await engine.runAudioSelfTest();
        checks.push({
          id: "central-audio-processing",
          status: audioTest.status === "PASS" ? "PASS" : "FAIL",
          message: audioTest.status === "PASS"
            ? "Synthetic audio processing passed: render, gain, EQ/filter, dynamics, speed path, signal integrity, and buffer format."
            : "Synthetic audio processing failed; inspect the individual audio checks.",
          details: audioTest
        });
        for (const item of audioTest.checks || []) checks.push({ ...item, id: `central-audio:${item.id}` });
      } catch (error) {
        checks.push({ id: "central-audio-processing", status: "FAIL", message: `Synthetic audio processing self-test failed: ${safeText(error?.message || error)}` });
      }
      if (typeof engine.runTreatmentCertification === "function") {
        try {
          const treatmentReport = await engine.runTreatmentCertification(options.documentRef);
          checks.push({ id: "audio-treatment-suite", status: treatmentReport.status, message: treatmentReport.message, details: treatmentReport });
          for (const item of treatmentReport.treatments || []) {
            checks.push({ id: `audio-treatment:${item.id}`, status: item.status === "PASS" || item.status === "FAIL" ? item.status : "WARN", message: item.message, details: item });
          }
        } catch (error) {
          checks.push({ id: "audio-treatment-suite", status: "FAIL", message: `Audio treatment certification failed: ${safeText(error?.message || error)}` });
        }
      } else {
        checks.push({ id: "audio-treatment-suite", status: "WARN", message: "The central engine does not expose treatment coverage certification." });
      }
    } else {
      checks.push({ id: "central-audio-processing", status: "WARN", message: "MELOVA ENGINE is running but does not expose the audio-processing self-test." });
    }
  } else {
    checks.push({ id: "central-audio-processing", status: "WARN", message: "Audio processing self-test awaits the MELOVA ENGINE initialization button; browser audio requires a user gesture." });
  }

  // Inventory treatment surfaces separately from functional proof. A UI is not treated as
  // certified until a real user media file has been processed and reviewed.
  const treatmentSurfaces = [
    { id: "speed", label: "Speed / Vitesse", elementIds: ["speedSongFile", "engineSpeed"] },
    { id: "clean", label: "Voice cleaning", elementIds: ["cleanAudioFile", "cleanFile", "cleanVoiceResult"] },
    { id: "remix", label: "Remix", elementIds: ["remixAudio", "remixFile"] },
    { id: "mastering", label: "Mastering", elementIds: ["masterResultPreview", "masterFile"] },
    { id: "separation", label: "Separation", elementIds: ["separationFile", "separateAudioFile"] }
  ];
  for (const treatment of treatmentSurfaces) {
    const found = treatment.elementIds.filter(id => !!options.documentRef?.getElementById?.(id));
    checks.push({
      id: `audio-treatment-interface:${treatment.id}`,
      status: found.length ? "WARN" : "WARN",
      message: found.length
        ? `${treatment.label} interface detected (${found.join(", ")}); real-file processing and output review are still required for functional certification.`
        : `${treatment.label} interface was not detected; treatment coverage is not confirmed.`,
      details: { interfaceDetected: found.length > 0, elementIds: found, functionalCertification: "PENDING_REAL_MEDIA_TEST" }
    });
  }

  // Read-only verification of the real central instrument-library API.
  // list() reads IndexedDB; it does not add, alter, or delete samples.
  const instrumentLibrary = options.windowRef?.MelovaInstrumentLibrary;
  if (typeof instrumentLibrary?.list === "function") {
    try {
      const samples = await instrumentLibrary.list();
      if (Array.isArray(samples)) {
        checks.push({
          id: "instrument-library:read",
          status: "PASS",
          message: `Instrument library is readable (${samples.length} sample(s)).`,
          details: { sampleCount: samples.length, readOnly: true }
        });
      } else {
        checks.push({ id: "instrument-library:read", status: "FAIL", message: "The library returned an unexpected data format." });
      }
    } catch {
      checks.push({ id: "instrument-library:read", status: "FAIL", message: "Reading the instrument library failed." });
    }
  } else {
    checks.push({ id: "instrument-library:read", status: "FAIL", message: "MelovaInstrumentLibrary.list API is unavailable; IndexedDB access is not confirmed." });
  }

  for (const module of runtime.modules) {
    for (const elementId of module.foundIds) {
      checks.push({ id: `dom:${module.id}:${elementId}`, status: "PASS", message: `${module.label} interface detected.` });
    }
    if (!module.available) {
      checks.push({ id: `dom:${module.id}`, status: module.required ? "FAIL" : "WARN", message: `${module.label} interface not detected.` });
    }
  }

  const baseUrl = options.baseUrl || options.windowRef?.location?.origin || globalThis.location?.origin;
  const endpointReport = await runQualityControl({
    baseUrl,
    fetchImpl,
    timeoutMs: options.timeoutMs || 5000,
    endpoints: options.endpoints || [
      { id: "app-version", path: "/api/version", critical: true, expectJson: true },
      { id: "engine-readiness", path: "/api/engines/status", critical: false, expectJson: true },
      { id: "autoconfig-diagnostics", path: "/api/autoconfig/diagnostics", critical: false, expectJson: true }
    ]
  });
  checks.push(...endpointReport.checks);

  // Optional live connection to the separate MELOVA RÉA Worker.
  // Only public GET health/metadata routes are queried; no audio or paid job is submitted.
  const reaWorkerUrl = String(options.reaWorkerUrl || "").trim();
  if (reaWorkerUrl) {
    const reaReport = await runQualityControl({
      baseUrl: reaWorkerUrl,
      fetchImpl,
      timeoutMs: options.timeoutMs || 5000,
      endpoints: [
        { id: "rea-health", path: "/health", critical: false, expectJson: true },
        { id: "rea-version", path: "/api/version", critical: false, expectJson: true },
        { id: "rea-engine-status", path: "/api/engines/status", critical: false, expectJson: true },
        { id: "rea-autoconfig-diagnostics", path: "/api/autoconfig/diagnostics", critical: false, expectJson: true }
      ]
    });
    checks.push(...reaReport.checks.map(check => ({ ...check, id: `rea-worker:${check.id}` })));
  } else {
    checks.push({
      id: "rea-worker:url",
      status: "WARN",
      message: "MELOVA RÉA Worker URL not provided; remote engine connectivity was not tested."
    });
  }

  if (typeof fetchImpl === "function" && baseUrl) {
    for (const spec of MODULES.filter(item => item.assetPaths)) {
      for (const path of spec.assetPaths) {
        try {
          const response = await fetchImpl(new URL(path, baseUrl).toString(), { method: "GET", cache: "no-store", redirect: "error" });
          checks.push({ id: `asset:${spec.id}`, status: response.ok ? "PASS" : "WARN", message: response.ok ? `${spec.label} file is accessible.` : `${spec.label} file could not be confirmed (${response.status}).`, details: { httpStatus: response.status } });
        } catch {
          checks.push({ id: `asset:${spec.id}`, status: "WARN", message: `${spec.label} file is inaccessible or the check was blocked.` });
        }
      }
    }
  }

  for (const intervention of runtime.interventions) checks.push({ id: "human-intervention", status: "WARN", message: safeText(intervention) });
  const gate = evaluateQualityGate(checks);
  return {
    engine: "MELOVA AUTO CONFIG ENGINE",
    version: AUTO_CONFIG_ENGINE_VERSION,
    startedAt,
    completedAt: new Date().toISOString(),
    status: gate.status,
    releaseAllowed: gate.releaseAllowed,
    summary: { passed: gate.passed, warnings: gate.warnings, failed: gate.failed, total: gate.total },
    modules: runtime.modules,
    limits: runtime.limits,
    centralAudioEngine: runtime.centralAudioEngine,
    interventions: runtime.interventions,
    safeActions: ["Detect application interfaces", "Validate processor registry and dependencies", "Verify engine assets", "Check API routes with GET requests", "Prepare a preproduction report"],
    forbiddenAutomaticActions: ["Read or display FAL_KEY or other secrets", "Modify Cloudflare variables", "Create or modify Worker routes", "Submit paid fal.ai jobs", "Deploy to production"],
    deploymentDecision: "PREPRODUCTION_ONLY",
    productionDeploymentAuthorized: false,
    checks
  };
}
