import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const marker = "/* MELOVA ENGINE — noyau audio partagé";
const start = html.indexOf(marker);
assert.notEqual(start, -1, "central MELOVA ENGINE block must exist");
const scriptEnd = html.indexOf("</script>", start);
assert.notEqual(scriptEnd, -1, "central MELOVA ENGINE script must close");
const engineSource = html.slice(start, scriptEnd);

function createHarness({ failFirstResume = false } = {}) {
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, {
      id, value: id === "engineMasterVolume" ? "85" : "96",
      disabled: false, textContent: "", dataset: {},
      addEventListener() {}
    });
    return elements.get(id);
  };
  let resumeCalls = 0;
  class MockAudioContext {
    constructor() {
      this.state = "suspended";
      this.sampleRate = 48000;
      this.currentTime = 0;
      this.destination = {};
      this.gain = { value: 1, setTargetAtTime() {} };
    }
    createGain() { return { gain: { value: 1, setTargetAtTime() {} }, connect() {} }; }
    createAnalyser() { return { fftSize: 0, connect() {} }; }
    async resume() {
      resumeCalls += 1;
      if (failFirstResume && resumeCalls === 1) throw new Error("gesture blocked");
      this.state = "running";
    }
  }
  const document = {
    getElementById: getElement,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  const window = {
    AudioContext: MockAudioContext,
    webkitAudioContext: null,
    dispatchEvent() {},
    MELOVA_PROJECT: null
  };
  const sandbox = {
    window, document, console,
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    Map, Set, Error, Number, String, Math
  };
  vm.runInNewContext(engineSource, sandbox);
  return { engine: window.MELOVA_ENGINE, get resumeCalls() { return resumeCalls; } };
}

test("MELOVA ENGINE restores ready state after resuming an existing suspended context", async () => {
  const h = createHarness();
  const readyEvents = [];
  h.engine.on("ready", detail => readyEvents.push(detail));
  await h.engine.init();
  assert.equal(h.engine.state, "ready");
  h.engine.context.state = "suspended";
  h.engine.state = "idle";
  await h.engine.init();
  assert.equal(h.engine.state, "ready");
  assert.equal(h.engine.context.state, "running");
  assert.equal(readyEvents.length, 2);
  assert.equal(h.resumeCalls, 2);
});

test("MELOVA ENGINE can retry after the first AudioContext resume is rejected", async () => {
  const h = createHarness({ failFirstResume: true });
  await assert.rejects(h.engine.init(), /gesture blocked/);
  assert.equal(h.engine.state, "awaiting_user_gesture");
  await h.engine.init();
  assert.equal(h.engine.state, "ready");
  assert.equal(h.engine.context.state, "running");
  assert.equal(h.resumeCalls, 2);
});

test("concurrent MELOVA ENGINE initialization calls share one initialization", async () => {
  const h = createHarness();
  const [a, b] = await Promise.all([h.engine.init(), h.engine.init()]);
  assert.equal(a, b);
  assert.equal(h.engine.state, "ready");
  assert.equal(h.resumeCalls, 1);
});
