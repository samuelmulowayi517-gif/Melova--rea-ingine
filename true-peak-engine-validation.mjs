import assert from "node:assert/strict";
import { MELOVA_DSP_ENGINE as dsp } from "../engines/melova-dsp-engine.js";

const sampleRate = 48000;
function makeBuffer(samples) {
  const data = Float32Array.from(samples);
  return { numberOfChannels: 1, length: data.length, sampleRate, getChannelData: () => data };
}
const sine = makeBuffer(Array.from({length: 4800}, (_, i) => 0.5 * Math.sin(2 * Math.PI * 997 * i / sampleRate)));
for (const factor of [4, 8, 16]) {
  const result = dsp.measureTruePeak(sine, {oversampling: factor});
  assert.equal(result.oversampling, factor);
  assert.ok(Number.isFinite(result.truePeakDbtp));
  assert.ok(result.truePeakDbtp >= result.samplePeakDbfs - 0.05, "true peak estimate should not materially under-read sample peak");
}
assert.throws(() => dsp.measureTruePeak(sine, {oversampling: 2}), /4, 8, or 16/);
const invalid = makeBuffer([0, 0.2, Number.NaN, -0.2]);
assert.throws(() => dsp.measureTruePeak(invalid, {oversampling: 4}), /non-finite sample/);

console.log("PASS: True Peak 4x/8x/16x, invalid factor, malformed samples");
console.log(`REFERENCE: 997 Hz sine sample peak ${dsp.measureTruePeak(sine, {oversampling: 8}).samplePeakDbfs.toFixed(3)} dBFS`);
