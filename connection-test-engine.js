/**
 * MELOVA CONNECTION TEST ENGINE — V2.0.0
 * Read-only verification of local processor assets and an optional external RÉA Worker.
 * Never sends audio, never submits provider jobs, never reads or returns secrets.
 */
export const CONNECTION_TEST_ENGINE_VERSION = "2.0.0";
export const PROCESSOR_TARGETS = Object.freeze([
  { id: "AUTO_CONFIG_ENGINE", label: "AUTO CONFIG ENGINE", asset: "/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js" },
  { id: "DSP_ENGINE", label: "DSP ENGINE" },
  { id: "INTELLIGENCE_ENGINE", label: "INTELLIGENCE ENGINE" },
  { id: "SEPARATION_ENGINE", label: "SEPARATION ENGINE — voie locale", asset: "/separation-offline/index.html" },
  { id: "MASTERING_ENGINE", label: "MASTERING ENGINE" },
  { id: "RESTORATION_ENGINE", label: "RESTORATION ENGINE" },
  { id: "STUDIO_ENGINE", label: "STUDIO ENGINE" },
  { id: "SYNTHESIS_ENGINE", label: "SYNTHESIS ENGINE" },
  { id: "AUDIO_INTELLIGENCE_ENGINE", label: "AUDIO INTELLIGENCE ENGINE" },
  { id: "MEDIA_ENGINE", label: "MEDIA ENGINE" },
  { id: "QUALITY_CONTROL_ENGINE", label: "QUALITY CONTROL ENGINE", asset: "/MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js" },
  { id: "UNIVERSAL_EXECUTION_ENGINE", label: "UNIVERSAL EXECUTION ENGINE" }
]);

const NOT_TESTED = "NOT_TESTED";
const safeMessage = value => String(value ?? "").replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, "$1=[MASQUÉ]").slice(0, 220);

async function getWithTimeout(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method: "GET",
      headers: { accept: "application/json, */*" },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeHttpsBase(value) {
  const url = new URL(String(value || ""));
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new TypeError("L’URL du Worker doit utiliser HTTPS.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

/**
 * Tests whether declared module assets are actually served. Processors without
 * a real asset/health endpoint remain NOT_TESTED; registry declarations never pass.
 */
export async function testProcessorConnections(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const baseUrl = options.baseUrl || globalThis.location?.origin;
  const registry = Array.isArray(options.registry) ? options.registry : [];
  const byId = new Map(registry.map(item => [item?.id, item]));
  const timeoutMs = Math.min(15000, Math.max(1000, Number(options.timeoutMs) || 6000));
  const results = [];

  for (const target of PROCESSOR_TARGETS) {
    const declared = byId.get(target.id);
    if (!declared) {
      results.push({ id: target.id, label: target.label, status: NOT_TESTED, message: "Processeur absent du registre fourni." });
      continue;
    }
    if (declared.enabled === false || declared.available === false || declared.status === "planned") {
      results.push({ id: target.id, label: target.label, status: NOT_TESTED, message: "Processeur déclaré indisponible ou planifié ; aucune sonde réelle disponible." });
      continue;
    }
    if (!target.asset) {
      results.push({ id: target.id, label: target.label, status: NOT_TESTED, message: "Aucun point d’entrée ou endpoint de santé réel n’est fourni pour ce processeur." });
      continue;
    }
    if (typeof fetchImpl !== "function" || !baseUrl) {
      results.push({ id: target.id, label: target.label, status: NOT_TESTED, message: "Environnement de vérification HTTP indisponible." });
      continue;
    }
    try {
      const url = new URL(target.asset, baseUrl).toString();
      const response = await getWithTimeout(fetchImpl, url, timeoutMs);
      results.push({
        id: target.id, label: target.label,
        status: response.ok ? "PASS" : "BLOCKED",
        message: response.ok ? "Fichier moteur servi par l’application." : `Fichier moteur inaccessible (HTTP ${response.status}).`,
        httpStatus: response.status
      });
    } catch (error) {
      results.push({ id: target.id, label: target.label, status: "BLOCKED", message: safeMessage(error?.message || "Échec de connexion.") });
    }
  }

  const summary = {
    total: results.length,
    passed: results.filter(x => x.status === "PASS").length,
    blocked: results.filter(x => x.status === "BLOCKED").length,
    notTested: results.filter(x => x.status === NOT_TESTED).length
  };
  return {
    engine: "MELOVA CONNECTION TEST ENGINE",
    version: CONNECTION_TEST_ENGINE_VERSION,
    mode: "READ_ONLY_GET",
    results,
    summary,
    productionAuthorized: false,
    secretsExposed: false,
    completedAt: new Date().toISOString()
  };
}

/** Verify only documented GET endpoints of an externally supplied Worker URL. */
export async function testWorkerConnections(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = Math.min(15000, Math.max(1000, Number(options.timeoutMs) || 6000));
  let base;
  try {
    base = normalizeHttpsBase(options.workerUrl);
  } catch (error) {
    return {
      status: NOT_TESTED,
      message: options.workerUrl ? safeMessage(error.message) : "URL du Worker non fournie ; vérification distante non exécutée.",
      routes: [],
      secretsExposed: false
    };
  }
  const paths = ["/health", "/api/version", "/api/engines/status", "/api/autoconfig/diagnostics", "/api/connection-tests"];
  const routes = [];
  for (const path of paths) {
    try {
      const response = await getWithTimeout(fetchImpl, `${base}${path}`, timeoutMs);
      routes.push({
        path, status: response.ok ? "PASS" : "BLOCKED",
        httpStatus: response.status,
        message: response.ok ? "Route GET accessible." :
          response.status === 503 ? "Route accessible mais service/configuration indisponible (HTTP 503)." : `Route non validée (HTTP ${response.status}).`
      });
    } catch (error) {
      routes.push({ path, status: "BLOCKED", message: safeMessage(error?.message || "Échec de connexion.") });
    }
  }
  const passed = routes.filter(x => x.status === "PASS").length;
  const blocked = routes.filter(x => x.status === "BLOCKED").length;
  return {
    status: blocked ? "BLOCKED" : "PASS",
    baseUrl: base,
    routes,
    summary: { total: routes.length, passed, blocked },
    secretsExposed: false,
    note: "Un HTTP 200 sur /api/engines/status ne prouve pas la validité de l’authentification fal.ai."
  };
}
