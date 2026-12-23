/**
 * MELOVA CONNECTION TEST ENGINE V1
 * Safe, read-only connectivity diagnostics. Never returns secret values.
 *
 * Integrators provide probe functions. External credentials must be checked
 * server-side (Cloudflare Worker), never in browser code.
 */
export const ENGINE_ID = "MELOVA_CONNECTION_TEST_ENGINE";
export const ENGINE_VERSION = "1.0.0";

const STATUS = Object.freeze({
  PASS: "PASS",
  WARNING: "WARNING",
  BLOCKED: "BLOCKED",
  NOT_TESTED: "NOT_TESTED",
});

function safeMessage(value, fallback) {
  const s = String(value || fallback || "Test unavailable");
  return s.replace(/(bearer\s+)[^\s]+/ig, "$1[REDACTED]")
          .replace(/(api[_-]?key|token|secret|authorization)(\s*[:=]\s*)[^\s,;]+/ig, "$1$2[REDACTED]")
          .slice(0, 240);
}

async function runProbe(item, timeoutMs) {
  if (typeof item.probe !== "function") {
    return { status: STATUS.NOT_TESTED, message: "Aucun test de connexion configuré." };
  }
  let timer;
  try {
    const result = await Promise.race([
      Promise.resolve().then(() => item.probe()),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Délai de vérification dépassé")), timeoutMs);
      }),
    ]);
    if (result === true || result?.ok === true) {
      return { status: STATUS.PASS, message: safeMessage(result?.message, "Connexion vérifiée.") };
    }
    if (result?.status === STATUS.WARNING) {
      return { status: STATUS.WARNING, message: safeMessage(result.message, "Connexion partielle.") };
    }
    return { status: STATUS.BLOCKED, message: safeMessage(result?.message, "Connexion non fonctionnelle.") };
  } catch (error) {
    return { status: STATUS.BLOCKED, message: safeMessage(error?.message, "Échec du test.") };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testConnections({
  connections = [],
  timeoutMs = 8000,
  environment = "unknown",
  now = () => new Date().toISOString(),
} = {}) {
  const results = [];
  for (const item of connections) {
    const outcome = await runProbe(item, timeoutMs);
    results.push({
      id: String(item.id || "unnamed"),
      from: String(item.from || "unknown"),
      to: String(item.to || "unknown"),
      category: String(item.category || "internal"),
      ...outcome,
    });
  }

  const counts = Object.fromEntries(Object.values(STATUS).map(s => [s, results.filter(r => r.status === s).length]));
  const overall = counts.BLOCKED ? STATUS.BLOCKED
    : counts.WARNING ? STATUS.WARNING
    : counts.NOT_TESTED ? STATUS.NOT_TESTED
    : STATUS.PASS;

  return {
    engine: ENGINE_ID,
    version: ENGINE_VERSION,
    generatedAt: now(),
    environment,
    overall,
    productionAllowed: overall === STATUS.PASS && results.length > 0,
    counts,
    results,
    security: {
      secretsExposed: false,
      mode: "read-only",
      note: "Les clés et jetons ne sont jamais inclus dans le rapport.",
    },
  };
}

export { STATUS };
