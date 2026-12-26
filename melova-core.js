/**
 * MELOVA CORE V1.1.0
 * Central local runtime, processor registry access, and event coordination.
 */
import { MELOVA_DSP_ENGINE } from "./melova-dsp-engine.js";

const VERSION = "1.1.0";
const listeners = new Map();
const processors = new Map();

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
  emit("processor.registered", { id: processor.id, version: processor.version || "unknown" });
  return processor;
}

function getStatus() {
  return Object.freeze({
    core: { id: "MELOVA_CORE", version: VERSION, ready: true },
    processors: [...processors.keys()],
    dsp: { id: MELOVA_DSP_ENGINE.id, version: MELOVA_DSP_ENGINE.version, ready: processors.has("DSP_ENGINE") },
    productionAuthorized: false
  });
}

async function selfTest() {
  const dsp = await MELOVA_DSP_ENGINE.selfTest();
  const registry = Array.isArray(window.MELOVA_PROCESSOR_REGISTRY)
    ? window.MELOVA_PROCESSOR_REGISTRY : [];
  const coreDeclared = registry.some(item => item.id === "MELOVA_CORE");
  const dspDeclared = registry.some(item => item.id === "DSP_ENGINE");
  const result = {
    passed: coreDeclared && dspDeclared && dsp.passed,
    coreDeclared, dspDeclared, dsp,
    productionAuthorized: false,
    checkedAt: new Date().toISOString()
  };
  emit("system.self-test.completed", result);
  return result;
}

registerProcessor(MELOVA_DSP_ENGINE);

window.MELOVA_DSP_ENGINE = MELOVA_DSP_ENGINE;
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

const runtime = document.getElementById("melovaCoreRuntime");
if (runtime) runtime.textContent = "CORE initialisé · DSP ENGINE enregistré · diagnostic local disponible.";
const dspStatus = document.getElementById("melovaDspRuntime");
if (dspStatus) dspStatus.textContent = "DSP ENGINE chargé · traitement local Web Audio prêt pour test navigateur.";
const selfTestButton = document.getElementById("melovaCoreSelfTest");
if (selfTestButton) {
  selfTestButton.addEventListener("click", async () => {
    selfTestButton.disabled = true;
    if (dspStatus) dspStatus.textContent = "Test CORE + DSP en cours…";
    try {
      const report = await selfTest();
      const message = report.passed
        ? "TEST RÉUSSI · CORE + DSP · " + report.dsp.sampleRate + " Hz · " + report.dsp.channels + " canal"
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
