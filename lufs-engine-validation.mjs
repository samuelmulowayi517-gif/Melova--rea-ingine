import assert from 'node:assert/strict';
import { MELOVA_LUFS_METER_ENGINE as meter } from '../engines/melova-lufs-meter-engine.js';

const sampleRate = 48000;
function makeBuffer(channelCount, seconds = 3, sample = (time) => 0.1 * Math.sin(2 * Math.PI * 1000 * time)) {
  const length = Math.round(sampleRate * seconds);
  const channels = Array.from({ length: channelCount }, (_, channel) =>
    Float32Array.from({ length }, (_, frame) => sample(frame / sampleRate, channel)));
  return { numberOfChannels: channelCount, length, sampleRate, getChannelData: (index) => channels[index] };
}

const mono = meter.analyzeLoudness(makeBuffer(1));
assert.ok(Math.abs(mono.integratedLufs - (-23.3)) < 1.5, 'mono 1 kHz reference is within expected tolerance');
assert.equal(mono.channels, 1);

const stereo = meter.analyzeLoudness(makeBuffer(2));
assert.ok(Math.abs((stereo.integratedLufs - mono.integratedLufs) - 3.0103) < 0.1, 'dual-mono stereo is 3.01 LU above mono');
assert.equal(stereo.channels, 2);

const silence = meter.analyzeLoudness(makeBuffer(1, 3, () => 0));
assert.equal(silence.integratedLufs, null);
assert.equal(silence.momentaryLufs, null);
assert.equal(silence.shortTermLufs, null);
assert.equal(silence.loudnessRangeLu, null);

const changing = meter.analyzeLoudness(makeBuffer(1, 8, (time) =>
  (time < 4 ? 0.03 : 0.2) * Math.sin(2 * Math.PI * 1000 * time)));
assert.ok(changing.loudnessRangeLu > 0, 'LRA responds to changing programme level');

const malformed = makeBuffer(1);
malformed.getChannelData(0)[10] = Number.NaN;
assert.throws(() => meter.analyzeLoudness(malformed), /non-finite sample/);
assert.throws(() => meter.analyzeLoudness(makeBuffer(3)), /mono and stereo only/);
assert.throws(() => meter.analyzeLoudness({ ...makeBuffer(1), sampleRate: 0 }), /valid decoded AudioBuffer/);
assert.equal(meter.selfTest().passed, true);

console.log('PASS: mono, stereo, silence, LRA dynamics, invalid samples, channel rejection, sample-rate validation, self-test');
console.log(`REFERENCE: mono ${mono.integratedLufs.toFixed(2)} LUFS; stereo ${stereo.integratedLufs.toFixed(2)} LUFS; LRA ${changing.loudnessRangeLu.toFixed(2)} LU`);
