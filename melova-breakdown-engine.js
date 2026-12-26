/**
 * MELOVA BREAKDOWN ENGINE V1.0.0
 * Controlled arrangement reduction for selected tracks in local browser rendering.
 */
function scheduleBreakdown(gainParam, options = {}) {
  if (!gainParam || typeof gainParam.setValueAtTime !== 'function' || typeof gainParam.linearRampToValueAtTime !== 'function') {
    throw new TypeError('A valid AudioParam gain target is required.');
  }
  const duration = Number(options.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('A positive render duration is required.');
  const baseGain = Number.isFinite(Number(options.baseGain)) ? Math.max(0, Number(options.baseGain)) : 1;
  const start = Math.max(0, Math.min(duration, Number(options.startAt) || 0));
  const section = Math.max(0, Math.min(duration - start, Number(options.sectionDuration) || 8));
  if (section <= 0) return Object.freeze({ start, sectionDuration: 0, targetLevel: 1 });
  const fade = Math.max(0.005, Math.min(section / 2, Number(options.fadeSeconds) || 0.5));
  const target = Math.max(0, Math.min(1, Number(options.targetLevel) || 0));
  const end = start + section;
  gainParam.setValueAtTime(baseGain, 0);
  gainParam.setValueAtTime(baseGain, start);
  gainParam.linearRampToValueAtTime(baseGain * target, Math.min(end, start + fade));
  gainParam.setValueAtTime(baseGain * target, Math.max(start + fade, end - fade));
  gainParam.linearRampToValueAtTime(baseGain, end);
  return Object.freeze({ start, sectionDuration: section, targetLevel: target, fadeSeconds: fade });
}
export const MELOVA_BREAKDOWN_ENGINE = Object.freeze({
  id: 'BREAKDOWN_ENGINE', name: 'MELOVA BREAKDOWN ENGINE', version: '1.0.0', ready: true,
  capabilities: ['selected-track-arrangement-reduction', 'adjustable-section-duration', 'smooth-fade-in-out', 'preserve-unselected-tracks'],
  scheduleBreakdown
});
window.MELOVA_BREAKDOWN_ENGINE = MELOVA_BREAKDOWN_ENGINE;
const registry = window.MELOVA_PROCESSOR_REGISTRY;
if (Array.isArray(registry)) {
  const index = registry.findIndex(item => item && item.id === MELOVA_BREAKDOWN_ENGINE.id);
  if (index >= 0) registry[index] = MELOVA_BREAKDOWN_ENGINE; else registry.push(MELOVA_BREAKDOWN_ENGINE);
}
if (window.MELOVA_ENGINE_HUB && typeof window.MELOVA_ENGINE_HUB.registerProcessor === 'function') window.MELOVA_ENGINE_HUB.registerProcessor(MELOVA_BREAKDOWN_ENGINE);
