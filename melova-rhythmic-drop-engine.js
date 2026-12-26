/**
 * MELOVA RHYTHMIC DROP ENGINE V1.0.0
 * Beat-synchronised gain automation for selected instrumental tracks.
 * Audio remains local in the browser; no network service is used.
 */
const VERSION = "1.0.0";

function scheduleGain(gainParam, options) {
  if (!gainParam || typeof gainParam.setValueAtTime !== "function") {
    throw new TypeError("A valid AudioParam gain target is required.");
  }
  const {
    baseGain = 1, duration, bpm = 100, startAt = 0,
    gate = 0.55, steps = [0, 4, 8, 12], depth = "hard"
  } = options || {};
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new RangeError("A positive render duration is required.");
  }
  const tempo = Math.max(40, Math.min(240, Number(bpm) || 100));
  const start = Math.max(0, Number(startAt) || 0);
  const gateRatio = Math.max(0.1, Math.min(0.9, Number(gate) || 0.55));
  const pattern = Array.isArray(steps)
    ? steps.map(Number).filter(step => Number.isInteger(step) && step >= 0 && step < 16)
    : [];
  const stepDuration = 60 / tempo / 4;
  const floor = depth === "soft" ? 0.18 : 0;
  const fade = Math.min(0.006, stepDuration * 0.08);
  gainParam.setValueAtTime(baseGain, 0);
  for (let barStart = start; barStart < duration; barStart += stepDuration * 16) {
    for (const step of pattern) {
      const at = barStart + step * stepDuration;
      if (at >= duration) continue;
      const end = Math.min(duration, at + stepDuration * gateRatio);
      gainParam.setValueAtTime(baseGain, at);
      gainParam.linearRampToValueAtTime(floor * baseGain, Math.min(end, at + fade));
      gainParam.setValueAtTime(floor * baseGain, Math.max(at + fade, end - fade));
      gainParam.linearRampToValueAtTime(baseGain, end);
    }
  }
  return Object.freeze({ bpm: tempo, stepDuration, steps: pattern.length, duration });
}

export const MELOVA_RHYTHMIC_DROP_ENGINE = Object.freeze({
  id: "RHYTHMIC_DROP_ENGINE",
  name: "MELOVA RHYTHMIC DROP ENGINE",
  version: VERSION,
  ready: true,
  capabilities: [
    "tempo-synchronised-instrument-cuts",
    "sixteen-step-pattern",
    "per-track-enable",
    "soft-or-hard-gate",
    "preserve-unselected-tracks"
  ],
  scheduleGain
});

window.MELOVA_RHYTHMIC_DROP_ENGINE = MELOVA_RHYTHMIC_DROP_ENGINE;
const registry = window.MELOVA_PROCESSOR_REGISTRY;
if (Array.isArray(registry)) {
  const index = registry.findIndex(item => item && item.id === MELOVA_RHYTHMIC_DROP_ENGINE.id);
  if (index >= 0) registry[index] = MELOVA_RHYTHMIC_DROP_ENGINE;
  else registry.push(MELOVA_RHYTHMIC_DROP_ENGINE);
}
if (window.MELOVA_ENGINE_HUB && typeof window.MELOVA_ENGINE_HUB.registerProcessor === "function") {
  window.MELOVA_ENGINE_HUB.registerProcessor(MELOVA_RHYTHMIC_DROP_ENGINE);
}
