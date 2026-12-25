// Moteur d'auto-configuration : lit l'environnement du Worker, valide, déduit le mode.
// Pour ajouter un service, ajouter une ligne au SCHEMA.
export const SCHEMA = [
  { key: "audioProcessingService", env: "AUDIO_PROCESSING_URL", type: "url" },
  { key: "separationService", env: "SEPARATION_API_URL", type: "url" },
  { key: "falApiKey", env: "FAL_KEY", type: "secret" }
];

function check(type, raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "missing";
  if (type === "url") {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.username || url.password) return "invalid";
    } catch {
      return "invalid";
    }
  }
  return "ok";
}

// Ne renvoie jamais les valeurs, seulement leur état.
export function resolveConfig(env = {}) {
  const states = Object.fromEntries(SCHEMA.map(o => [o.key, check(o.type, env[o.env])]));
  const configured = Object.fromEntries(SCHEMA.map(o => [o.key, states[o.key] === "ok"]));
  const missing = SCHEMA.filter(o => states[o.key] === "missing").map(o => o.key);
  const invalid = SCHEMA.filter(o => states[o.key] === "invalid").map(o => o.key);
  const count = Object.values(configured).filter(Boolean).length;
  const mode = count === SCHEMA.length ? "full" : count === 0 ? "gateway_only" : "partial";
  return { mode, configured, missing, invalid };
}
