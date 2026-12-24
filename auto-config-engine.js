/**
 * MELOVA AUTO CONFIG ENGINE — V1.2.0
 * Read-only preproduction discovery, dependency validation and safe planning. Never reads secrets,
 * writes Worker bindings, changes routes, or submits provider jobs.
 */
export const AUTO_CONFIG_ENGINE_VERSION = "1.4.0";


// AUTO CONFIG is self-contained: it must not fail merely because a secondary
// QUALITY CONTROL module is absent or has a bad public path.
function checkModuleRegistry(modules = []) {
  const checks = [], seen = new Set();
  if (!Array.isArray(modules)) return [{ id:"module-registry", status:"FAIL", message:"Le registre des modules doit être une liste." }];
  for (const module of modules) {
    const id = typeof module?.id === "string" ? module.id.trim() : "";
    if (!id) { checks.push({id:"module-id",status:"FAIL",message:"Un module ne possède pas d'identifiant."}); continue; }
    if (seen.has(id)) { checks.push({id:`module:${id}`,status:"FAIL",message:"Identifiant de module dupliqué."}); continue; }
    seen.add(id);
    if (module.enabled === false) checks.push({id:`module:${id}`,status:"WARN",message:"Module désactivé."});
    else if (module.required === true && module.available === false) checks.push({id:`module:${id}`,status:"FAIL",message:"Module requis indisponible."});
    else if (module.available === false) checks.push({id:`module:${id}`,status:"WARN",message:"Module facultatif indisponible."});
    else checks.push({id:`module:${id}`,status:"PASS",message:"Déclaration du module cohérente."});
  }
  if (!checks.length) checks.push({id:"module-registry",status:"WARN",message:"Aucun module n'a été fourni au contrôle."});
  return checks;
}
function evaluateQualityGate(checks = []) {
  const list = Array.isArray(checks) ? checks : [];
  const failed = list.filter(x => x?.status === "FAIL"), warnings = list.filter(x => x?.status === "WARN");
  return { status:failed.length?"FAIL":warnings.length?"WARN":"PASS", releaseAllowed:failed.length===0,
    failed:failed.length,warnings:warnings.length,passed:list.filter(x=>x?.status==="PASS").length,total:list.length };
}
async function runQualityControl(options = {}) {
  const checks = [];
  let base;
  try {
    const u = new URL(options.baseUrl);
    if (u.protocol !== "https:" && !["localhost","127.0.0.1"].includes(u.hostname)) throw new Error();
    u.hash=""; u.search=""; base=u.toString().replace(/\/$/,"");
  } catch { checks.push({id:"base-url",status:"FAIL",message:"Adresse de diagnostic HTTPS invalide."}); }
  const fetcher = options.fetchImpl || globalThis.fetch;
  if (base && typeof fetcher !== "function") checks.push({id:"fetch-api",status:"FAIL",message:"API fetch indisponible."});
  if (base && typeof fetcher === "function") {
    for (const endpoint of (Array.isArray(options.endpoints)?options.endpoints:[
      {id:"app-version",path:"/api/version",critical:true,expectJson:true},
      {id:"engine-readiness",path:"/api/engines/status",critical:false,expectJson:true},
      {id:"autoconfig-diagnostics",path:"/api/autoconfig/diagnostics",critical:false,expectJson:true}
    ])) {
      const id=typeof endpoint?.id==="string"?endpoint.id:"endpoint-unknown";
      if (typeof endpoint?.path!=="string" || !endpoint.path.startsWith("/")) {
        checks.push({id:`route:${id}`,status:"FAIL",message:"Déclaration de route invalide."}); continue;
      }
      try {
        const response=await fetcher(`${base}${endpoint.path}`,{method:"GET",headers:{accept:"application/json"},cache:"no-store",redirect:"error"});
        if(response.ok) checks.push({id:`route:${id}`,status:"PASS",message:`Route disponible (${response.status}).`,details:{httpStatus:response.status}});
        else {
          const protectedOptional=[401,403,503].includes(response.status)&&endpoint.critical!==true;
          checks.push({id:`route:${id}`,status:protectedOptional?"WARN":endpoint.critical===true?"FAIL":"WARN",
            message:protectedOptional?`Route protégée ou dépendance non configurée (${response.status}).`:`Route indisponible (${response.status}).`,details:{httpStatus:response.status}});
        }
      } catch {
        checks.push({id:`route:${id}`,status:endpoint.critical===true?"FAIL":"WARN",message:"Connexion impossible ou réponse invalide."});
      }
    }
  }
  if (Array.isArray(options.modules)) checks.push(...checkModuleRegistry(options.modules));
  const gate=evaluateQualityGate(checks);
  return {engine:"MELOVA QUALITY CONTROL ENGINE",version:"embedded-readonly",startedAt:new Date().toISOString(),completedAt:new Date().toISOString(),...gate,checks};
}

const MODULES = Object.freeze([
  { id: "auto-config", label: "AUTO CONFIG ENGINE", required: true, elementIds: ["hubRunAutoConfig"], assetPaths: ["/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js"] },
  { id: "quality-control", label: "QUALITY CONTROL ENGINE", required: true, elementIds: ["melovaQcRun"], assetPaths: ["/MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js"] },
  { id: "studio-ui", label: "STUDIO", required: true, elementIds: ["engineSpeed", "originalFile"] },
  { id: "clean-ui", label: "CLEAN", required: false, elementIds: ["cleanAudioFile", "cleanFile"] },
  { id: "separation-ui", label: "SEPARATION", required: false, elementIds: ["separationFile", "separateAudioFile"] },
  { id: "rea-ui", label: "RÉA", required: false, elementIds: ["reaFilmProduction"] },
  { id: "services-ui", label: "SERVICES", required: false, elementIds: ["melovaServicesCard"] },
  { id: "instrument-library", label: "BIBLIOTHÈQUE INSTRUMENTALE", required: true, elementIds: ["melovaInstrumentLibrary", "milList"] }
]);


/** Validate a declared processor dependency graph without executing processors. */
export function validateProcessorRegistry(registry) {
  if (!Array.isArray(registry)) return [{ id: "processor-registry", status: "WARN", message: "Registre des processeurs non déclaré : leur connectivité ne peut pas être confirmée." }];
  const checks = [];
  const byId = new Map();
  for (const item of registry) {
    const id = typeof item?.id === "string" ? item.id.trim() : "";
    if (!id) { checks.push({ id: "processor-id", status: "FAIL", message: "Un processeur ne possède pas d'identifiant valide." }); continue; }
    if (byId.has(id)) { checks.push({ id: `processor:${id}`, status: "FAIL", message: "Identifiant de processeur dupliqué." }); continue; }
    byId.set(id, item);
  }

  // Validate dependencies and distinguish declaration from actual operational proof.
  for (const [id, item] of byId) {
    const dependencies = Array.isArray(item.dependencies) ? item.dependencies : [];
    if (!Array.isArray(item.dependencies)) checks.push({ id: `dependencies:${id}`, status: "FAIL", message: `La liste des dépendances de ${id} est invalide.` });
    if (new Set(dependencies).size !== dependencies.length) checks.push({ id: `dependencies:${id}`, status: "FAIL", message: `Dépendance dupliquée pour ${id}.` });
    for (const dependency of dependencies) {
      const target = byId.get(dependency);
      if (!target) checks.push({ id: `dependency:${id}:${dependency}`, status: item.required ? "FAIL" : "WARN", message: `Dépendance ${dependency} absente pour ${id}.` });
      else if (target.enabled === false || target.available === false) checks.push({ id: `dependency:${id}:${dependency}`, status: item.required ? "FAIL" : "WARN", message: `Dépendance ${dependency} indisponible pour ${id}.` });
      else checks.push({ id: `dependency:${id}:${dependency}`, status: "PASS", message: `Dépendance ${dependency} déclarée disponible pour ${id}.` });
    }
    if (item.required && (item.enabled === false || item.available === false)) checks.push({ id: `processor:${id}`, status: "FAIL", message: `Processeur requis ${id} désactivé ou indisponible.` });
    else if (item.enabled === false || item.available === false) checks.push({ id: `processor:${id}`, status: "WARN", message: `Processeur ${id} non disponible ; aucune capacité opérationnelle n'est certifiée.` });
    else checks.push({ id: `processor:${id}`, status: "PASS", message: `Déclaration du processeur ${id} cohérente ; cela ne constitue pas une certification fonctionnelle.` });

    const verification = item.verification || {};
    for (const stage of ["codePresence", "configuration", "connectivity", "functional"]) {
      if (typeof verification[stage] !== "string" || !verification[stage].trim()) {
        checks.push({ id: `evidence:${id}:${stage}`, status: "WARN", message: `Preuve ${stage} absente pour ${id}.` });
      } else if (/not_tested|not_certified|not_confirmed|requires_|unverified|planned/i.test(verification[stage])) {
        checks.push({ id: `evidence:${id}:${stage}`, status: "WARN", message: `Étape ${stage} non certifiée pour ${id}.` });
      }
    }
  }

  // Detect dependency cycles (including self-dependencies).
  const visiting = new Set(), visited = new Set();
  function visit(id, chain = []) {
    if (visiting.has(id)) {
      checks.push({ id: `dependency-cycle:${id}`, status: "FAIL", message: `Cycle de dépendances détecté : ${[...chain, id].join(" → ")}.` });
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of (Array.isArray(byId.get(id)?.dependencies) ? byId.get(id).dependencies : [])) if (byId.has(dep)) visit(dep, [...chain, id]);
    visiting.delete(id); visited.add(id);
  }
  for (const id of byId.keys()) visit(id);

  if (!checks.length) checks.push({ id: "processor-registry", status: "WARN", message: "Aucun processeur déclaré dans le registre." });
  return checks;
}

function safeText(value) {
  return String(value ?? "").replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, "$1=[MASQUÉ]").slice(0, 220);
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
  checks.push(...validateProcessorRegistry(options.processorRegistry ?? options.windowRef?.MELOVA_PROCESSOR_REGISTRY));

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
          message: `Bibliothèque instrumentale accessible en lecture (${samples.length} échantillon(s)).`,
          details: { sampleCount: samples.length, readOnly: true }
        });
      } else {
        checks.push({ id: "instrument-library:read", status: "FAIL", message: "La bibliothèque a répondu avec un format inattendu." });
      }
    } catch {
      checks.push({ id: "instrument-library:read", status: "FAIL", message: "La lecture de la bibliothèque instrumentale a échoué." });
    }
  } else {
    checks.push({ id: "instrument-library:read", status: "FAIL", message: "API MelovaInstrumentLibrary.list indisponible ; liaison IndexedDB non confirmée." });
  }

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
      { id: "app-version", path: "/api/version", critical: true, expectJson: true },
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
    safeActions: ["Détection des interfaces", "Validation du registre des processeurs et de leurs dépendances", "Vérification des fichiers moteurs", "Contrôle GET des routes", "Préparation du rapport de préproduction"],
    forbiddenAutomaticActions: ["Lecture ou affichage de FAL_KEY et autres secrets", "Modification des variables Cloudflare", "Création ou modification de routes Worker", "Lancement de jobs payants fal.ai", "Déploiement en production"],
    deploymentDecision: "PREPRODUCTION_ONLY",
    productionDeploymentAuthorized: false,
    checks
  };
}
