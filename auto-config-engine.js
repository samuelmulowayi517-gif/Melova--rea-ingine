/**
 * MELOVA AUTO CONFIG ENGINE — V1.0.0
 * Read-only discovery + safe initialization planner. Never reads secrets,
 * writes Worker bindings, changes routes, or submits provider jobs.
 */
import { runQualityControl, checkModuleRegistry, evaluateQualityGate } from "../../../MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js";

export const AUTO_CONFIG_ENGINE_VERSION = "1.1.0";

const MODULES = Object.freeze([
  { id: "auto-config", label: "AUTO CONFIG ENGINE", required: true, elementIds: ["hubRunAutoConfig"], assetPaths: ["/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js"] },
  { id: "quality-control", label: "QUALITY CONTROL ENGINE", required: true, elementIds: ["melovaQcRun"], assetPaths: ["/MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js"] },
  { id: "studio-ui", label: "STUDIO", required: true, elementIds: ["engineSpeed", "originalFile"] },
  { id: "clean-fallback", label: "CLEAN FALLBACK ENGINE", required: true, elementIds: ["cleanVoiceFile", "cleanVoiceButton"], runtimeFunction: "runMelovaCleanFallback" },
  { id: "fal-clean-client", label: "FAL.AI CLEAN CLIENT", required: false, elementIds: ["cleanVoiceButton"], runtimeFunction: "runMelovaFalVoiceClean" },
  { id: "separation-ui", label: "SEPARATION CLIENT", required: false, elementIds: ["melovaSeparateButton"] },
  { id: "rea-ui", label: "RÉA", required: false, elementIds: ["reaFilmProduction"] },
  { id: "services-ui", label: "SERVICES", required: false, elementIds: ["melovaServicesCard"] }
]);

function safeText(value) {
  return String(value ?? "").replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, "$1=[MASQUÉ]").slice(0, 220);
}

export function detectRuntime({ documentRef = globalThis.document, windowRef = globalThis.window } = {}) {
  const modules = MODULES.map(spec => {
    const foundIds = spec.elementIds.filter(id => !!documentRef?.getElementById?.(id));
    const elementsReady = spec.elementIds.length ? foundIds.length === spec.elementIds.length : true;
    const runtimeReady = spec.runtimeFunction ? typeof windowRef?.[spec.runtimeFunction] === "function" : true;
    const available = elementsReady && runtimeReady;
    return { id: spec.id, label: spec.label, required: spec.required, available, enabled: true, foundIds, runtimeFunction: spec.runtimeFunction || null };
  });
  const limits = {
    maxFileSizeBytes: 90 * 1024 * 1024,
    maxDurationSeconds: 900,
    secureContext: windowRef?.isSecureContext === true,
    fetchAvailable: typeof windowRef?.fetch === "function" || typeof globalThis.fetch === "function",
    webAudioAvailable: !!(windowRef?.AudioContext || windowRef?.webkitAudioContext)
  };
  const interventions = [];
  if (!limits.secureContext) interventions.push("Utiliser HTTPS pour activer les fonctions sécurisées du navigateur.");
  if (!limits.fetchAvailable) interventions.push("API fetch absente : vérifier la compatibilité du navigateur.");
  if (!limits.webAudioAvailable) interventions.push("Web Audio API indisponible : l'analyse audio locale ne peut pas démarrer.");
  return { modules, limits, interventions };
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

  for (const module of runtime.modules) {
    for (const elementId of module.foundIds) {
      checks.push({ id: `dom:${module.id}:${elementId}`, status: "PASS", message: `Interface ${module.label} détectée.` });
    }
    if (!module.available) {
      checks.push({ id: `dom:${module.id}`, status: module.required ? "FAIL" : "WARN", message: `Interface ${module.label} non détectée.` });
    }
  }

  const baseUrl = options.baseUrl || options.windowRef?.location?.origin || globalThis.location?.origin;
  const endpointReport = await runQualityControl({
    baseUrl,
    fetchImpl,
    timeoutMs: options.timeoutMs || 5000,
    endpoints: options.endpoints || [
      { id: "worker-health", path: "/api/health", critical: true, expectJson: true },
      { id: "engine-readiness-legacy", path: "/api/engine/status", critical: false, expectJson: true },
      { id: "engine-readiness", path: "/api/engines/status", critical: false, expectJson: true },
      { id: "autoconfig-diagnostics", path: "/api/autoconfig/diagnostics", critical: false, expectJson: true }
    ]
  });
  checks.push(...endpointReport.checks);

  if (typeof fetchImpl === "function" && baseUrl) {
    for (const spec of MODULES.filter(item => item.assetPaths)) {
      for (const path of spec.assetPaths) {
        try {
          const response = await fetchImpl(new URL(path, baseUrl).toString(), { method: "GET", cache: "no-store", redirect: "error" });
          checks.push({ id: `asset:${spec.id}`, status: response.ok ? "PASS" : "WARN", message: response.ok ? `Fichier ${spec.label} accessible.` : `Fichier ${spec.label} non confirmé (${response.status}).`, details: { httpStatus: response.status } });
        } catch {
          checks.push({ id: `asset:${spec.id}`, status: "WARN", message: `Fichier ${spec.label} inaccessible ou contrôle bloqué.` });
        }
      }
    }
  }

  const engineHub = options.windowRef?.MELOVA_ENGINE_HUB || globalThis.window?.MELOVA_ENGINE_HUB;
  if (engineHub && typeof engineHub.testBus === "function") {
    try {
      const busResult = await engineHub.testBus();
      checks.push({
        id: "engine-hub-self-test",
        status: busResult?.ok === true && busResult?.received === true ? "PASS" : "FAIL",
        message: busResult?.ok === true && busResult?.received === true
          ? "MELOVA ENGINE HUB transmet et reçoit les événements."
          : "MELOVA ENGINE HUB ne confirme pas son auto-test."
      });
    } catch {
      checks.push({ id: "engine-hub-self-test", status: "FAIL", message: "Auto-test du MELOVA ENGINE HUB interrompu." });
    }
  } else {
    checks.push({ id: "engine-hub-self-test", status: "FAIL", message: "MELOVA ENGINE HUB absent ou non initialisé." });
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
    interventions: runtime.interventions,
    safeActions: ["Détection des interfaces réelles", "Vérification des fonctions locales", "Auto-test du bus MELOVA ENGINE HUB", "Vérification des fichiers moteurs", "Contrôle GET des routes", "Préparation du rapport de configuration"],
    forbiddenAutomaticActions: ["Lecture ou affichage de FAL_KEY et autres secrets", "Modification des variables Cloudflare", "Création ou modification de routes Worker", "Lancement de jobs payants fal.ai", "Déploiement en production"],
    checks
  };
}
