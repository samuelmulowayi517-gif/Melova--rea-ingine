/**
 * MELOVA CORE V1.1.0
 * Central local runtime, processor registry access, and event coordination.
 */
import { MELOVA_DSP_ENGINE } from "./melova-dsp-engine.js";
import { MELOVA_LUFS_METER_ENGINE } from "./melova-lufs-meter-engine.js";
import { MELOVA_RHYTHMIC_DROP_ENGINE } from "./melova-rhythmic-drop-engine.js";
import { MELOVA_BREAKDOWN_ENGINE } from "./melova-breakdown-engine.js";

const VERSION = "1.2.0";
const listeners = new Map();
const processors = new Map();

// Keep the public registry synchronized for the application diagnostics.
if (!Array.isArray(window.MELOVA_PROCESSOR_REGISTRY)) {
  window.MELOVA_PROCESSOR_REGISTRY = [];
}

const existingHub = window.MELOVA_ENGINE_HUB || null;

function emit(eventName, detail = {}) {
  const handlers = listeners.get(eventName);
  if (handlers) for (const handler of [...handlers]) {
    try { handler(detail); } catch (error) { console.error("MELOVA CORE listener", error); }
  }
  if (existingHub && typeof existingHub.emit === "function") {
    existingHub.emit(eventName, detail);
  } else {
    window.dispatchEvent(new CustomEvent(`melova:${eventName}`, { detail }));
  }
}

function on(eventName, handler) {
  if (typeof handler !== "function") throw new TypeError("Event handler must be a function.");
  if (!listeners.has(eventName)) listeners.set(eventName, new Set());
  listeners.get(eventName).add(handler);
  return () => listeners.get(eventName)?.delete(handler);
}

function registerProcessor(processor) {
  if (!processor || typeof processor.id !== "string" || !processor.id) {
    throw new TypeError("Processor requires a stable id.");
  }
  processors.set(processor.id, processor);
  const registry = window.MELOVA_PROCESSOR_REGISTRY;
  if (Array.isArray(registry)) {
    const index = registry.findIndex(item => item && item.id === processor.id);
    if (index >= 0) registry[index] = processor;
    else registry.push(processor);
  }
  emit("processor.registered", { id: processor.id, version: processor.version || "unknown" });
  return processor;
}

function getStatus() {
  return Object.freeze({
    core: { id: "MELOVA_CORE", version: VERSION, ready: true },
    processors: [...processors.keys()],
    lufsMeter: { id: MELOVA_LUFS_METER_ENGINE.id, version: MELOVA_LUFS_METER_ENGINE.version, ready: true },
    rhythmicDrop: { id: MELOVA_RHYTHMIC_DROP_ENGINE.id, version: MELOVA_RHYTHMIC_DROP_ENGINE.version, ready: MELOVA_RHYTHMIC_DROP_ENGINE.ready },
    breakdown: { id: MELOVA_BREAKDOWN_ENGINE.id, version: MELOVA_BREAKDOWN_ENGINE.version, ready: MELOVA_BREAKDOWN_ENGINE.ready },
    dsp: { id: MELOVA_DSP_ENGINE.id, version: MELOVA_DSP_ENGINE.version, ready: processors.has("DSP_ENGINE"), truePeak: typeof MELOVA_DSP_ENGINE.measureTruePeak === "function" },
    productionAuthorized: false
  });
}

async function selfTest() {
  const dsp = await MELOVA_DSP_ENGINE.selfTest();
  const lufsMeter = MELOVA_LUFS_METER_ENGINE.selfTest();
  const truePeakMeter = MELOVA_DSP_ENGINE.measureTruePeak;
  const truePeakDeclared = typeof truePeakMeter === "function";
  const coreDeclared = processors.has("MELOVA_CORE");
  const dspDeclared = processors.has("DSP_ENGINE");
  const lufsDeclared = processors.has("LUFS_METER_ENGINE");
  const rhythmicDropDeclared = processors.has("RHYTHMIC_DROP_ENGINE");
  const breakdownDeclared = processors.has("BREAKDOWN_ENGINE");
  const result = {
    passed: coreDeclared && dspDeclared && lufsDeclared && rhythmicDropDeclared && breakdownDeclared && truePeakDeclared && dsp.passed && lufsMeter.passed,
    coreDeclared, dspDeclared, lufsDeclared, rhythmicDropDeclared, breakdownDeclared, truePeakDeclared, dsp, lufsMeter,
    productionAuthorized: false,
    checkedAt: new Date().toISOString()
  };
  emit("system.self-test.completed", result);
  return result;
}

registerProcessor(MELOVA_DSP_ENGINE);
registerProcessor(MELOVA_LUFS_METER_ENGINE);
registerProcessor(MELOVA_RHYTHMIC_DROP_ENGINE);
registerProcessor(MELOVA_BREAKDOWN_ENGINE);

window.MELOVA_DSP_ENGINE = MELOVA_DSP_ENGINE;
window.MELOVA_LUFS_METER_ENGINE = MELOVA_LUFS_METER_ENGINE;
window.MELOVA_RHYTHMIC_DROP_ENGINE = MELOVA_RHYTHMIC_DROP_ENGINE;
window.MELOVA_BREAKDOWN_ENGINE = MELOVA_BREAKDOWN_ENGINE;
if (existingHub && typeof existingHub === "object" && Object.isExtensible(existingHub)) {
  if (typeof existingHub.registerProcessor !== "function") existingHub.registerProcessor = registerProcessor;
  if (typeof existingHub.getStatus !== "function") existingHub.getStatus = getStatus;
  if (typeof existingHub.selfTest !== "function") existingHub.selfTest = selfTest;
} else {
  window.MELOVA_ENGINE_HUB = { emit, on, registerProcessor, getStatus, selfTest };
}
window.MELOVA_CORE = Object.freeze({
  id: "MELOVA_CORE", version: VERSION, ready: true,
  registerProcessor, getStatus, selfTest, on, emit
});
registerProcessor(window.MELOVA_CORE);

const runtime = document.getElementById("melovaCoreRuntime");
if (runtime) runtime.textContent = "CORE initialisé · DSP, LUFS, TRUE PEAK, RHYTHMIC DROP et BREAKDOWN enregistrés · diagnostic local disponible.";
const dspStatus = document.getElementById("melovaDspRuntime");
if (dspStatus) dspStatus.textContent = "DSP ENGINE chargé · LUFS METER et TRUE PEAK enregistrés · traitement et mesures locales prêts pour test navigateur.";
const selfTestButton = document.getElementById("melovaCoreSelfTest");
if (selfTestButton) {
  selfTestButton.addEventListener("click", async () => {
    selfTestButton.disabled = true;
    if (dspStatus) dspStatus.textContent = "Test CORE + DSP en cours…";
    try {
      const report = await selfTest();
      const message = report.passed
        ? "TEST RÉUSSI · CORE + DSP + LUFS + TRUE PEAK · " + report.dsp.sampleRate + " Hz · LUFS " + report.lufsMeter.integratedLufs.toFixed(1) + " · TP " + report.dsp.truePeakDbtp.toFixed(2) + " dBTP"
        : "TEST INCOMPLET · consulter le diagnostic.";
      if (dspStatus) dspStatus.textContent = message;
      if (runtime) runtime.textContent = report.passed
        ? "CORE opérationnel · test local réussi."
        : "CORE chargé · test à examiner.";
    } catch (error) {
      if (dspStatus) dspStatus.textContent = "TEST ÉCHOUÉ · " + (error?.message || String(error));
      if (runtime) runtime.textContent = "CORE chargé · diagnostic DSP en échec.";
    } finally {
      selfTestButton.disabled = false;
    }
  });
}

emit("system.ready", getStatus());
