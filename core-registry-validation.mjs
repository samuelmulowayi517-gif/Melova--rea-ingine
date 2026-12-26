import assert from 'node:assert/strict';

class FakeOfflineAudioContext {
  constructor(numberOfChannels, length, sampleRate) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.destination = {};
    this.sourceBuffer = null;
    this.oscillatorStarted = false;
  }
  createBufferSource() {
    return {
      connect() {},
      set buffer(value) { this._buffer = value; },
      get buffer() { return this._buffer; },
      start: () => { this.sourceBuffer = this.sourceBuffer || null; }
    };
  }
  createOscillator() {
    return { frequency: { value: 440 }, connect() {}, start: () => { this.oscillatorStarted = true; } };
  }
  createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }; }
  createDynamicsCompressor() {
    return { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connect() {} };
  }
  createGain() { return { gain: { value: 1 }, connect() {} }; }
  async startRendering() {
    const channels = Array.from({ length: this.numberOfChannels }, (_, channel) => {
      const data = new Float32Array(this.length);
      if (this.oscillatorStarted) {
        for (let i = 0; i < data.length; i++) data[i] = 0.1 * Math.sin(2 * Math.PI * 440 * i / this.sampleRate);
      }
      return data;
    });
    return {
      numberOfChannels: this.numberOfChannels,
      length: this.length,
      sampleRate: this.sampleRate,
      duration: this.length / this.sampleRate,
      getChannelData: index => channels[index]
    };
  }
}

globalThis.OfflineAudioContext = FakeOfflineAudioContext;
globalThis.CustomEvent = class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } };
globalThis.document = { getElementById: () => null };
globalThis.window = { dispatchEvent() {} };

await import('../engines/melova-core.js');
const status = window.MELOVA_CORE.getStatus();
assert.equal(status.core.ready, true);
assert.equal(status.dsp.ready, true);
assert.equal(status.dsp.truePeak, true);
assert.equal(typeof window.MELOVA_DSP_ENGINE.measureTruePeak, 'function');
assert.equal(status.rhythmicDrop.ready, true);
assert.deepEqual(new Set(status.processors), new Set(['MELOVA_CORE', 'DSP_ENGINE', 'LUFS_METER_ENGINE', 'RHYTHMIC_DROP_ENGINE', 'BREAKDOWN_ENGINE']));
assert.deepEqual(new Set(window.MELOVA_PROCESSOR_REGISTRY.map(item => item.id)), new Set(['MELOVA_CORE', 'DSP_ENGINE', 'LUFS_METER_ENGINE', 'RHYTHMIC_DROP_ENGINE', 'BREAKDOWN_ENGINE']));
console.log('PASS: CORE, DSP, LUFS, TRUE PEAK, RHYTHMIC DROP, and BREAKDOWN processors register in both local and public registries.');
