/**
 * MELOVA LUFS METER ENGINE V1.0.2
 * Browser-local EBU R128 / ITU-R BS.1770-style loudness analysis.
 * Mono/stereo only until explicit multichannel channel mapping is supplied.
 */
const VERSION = "1.0.2";
const EPSILON = 1e-20;
const toDb = value => 10 * Math.log10(Math.max(value, EPSILON));

function validateBuffer(buffer) {
  if (!buffer || !Number.isInteger(buffer.numberOfChannels) || buffer.numberOfChannels < 1 ||
      !Number.isInteger(buffer.length) || buffer.length < 1 ||
      !Number.isFinite(buffer.sampleRate) || buffer.sampleRate <= 0) {
    throw new TypeError("A valid decoded AudioBuffer is required.");
  }
  if (buffer.numberOfChannels > 2) {
    throw new RangeError("LUFS analysis currently supports mono and stereo only; multichannel layout mapping is required.");
  }
}

function highPassCoefficients(sampleRate) {
  const f0 = 38.13547087602444, q = 0.5003270373238773;
  const w0 = 2 * Math.PI * f0 / sampleRate, cos = Math.cos(w0), sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const a0 = 1 + alpha;
  return { b0: ((1 + cos) / 2) / a0, b1: (-(1 + cos)) / a0,
    b2: ((1 + cos) / 2) / a0, a1: (-2 * cos) / a0, a2: (1 - alpha) / a0 };
}

function highShelfCoefficients(sampleRate) {
  const f0 = 1681.974450955533, gainDb = 3.999843853973347, q = 0.7071752369554196;
  const A = Math.pow(10, gainDb / 40), w0 = 2 * Math.PI * f0 / sampleRate;
  const cos = Math.cos(w0), sin = Math.sin(w0), alpha = sin / (2 * q);
  const beta = 2 * Math.sqrt(A) * alpha;
  const a0 = (A + 1) - (A - 1) * cos + beta;
  return {
    b0: (A * ((A + 1) + (A - 1) * cos + beta)) / a0,
    b1: (-2 * A * ((A - 1) + (A + 1) * cos)) / a0,
    b2: (A * ((A + 1) + (A - 1) * cos - beta)) / a0,
    a1: (2 * ((A - 1) - (A + 1) * cos)) / a0,
    a2: ((A + 1) - (A - 1) * cos - beta) / a0
  };
}

function filterChannel(input, coefficients) {
  const output = new Float64Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const { b0, b1, b2, a1, a2 } = coefficients;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    output[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
  }
  return output;
}

function percentile(values, fraction) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index), upper = Math.ceil(index);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

function analyzeLoudness(buffer) {
  validateBuffer(buffer);
  const rate = buffer.sampleRate, channels = [];
  const shelf = highShelfCoefficients(rate), highPass = highPassCoefficients(rate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const source = buffer.getChannelData(channel);
    if (!source || source.length !== buffer.length) {
      throw new TypeError(`Audio channel ${channel} has an invalid sample array.`);
    }
    for (let i = 0; i < source.length; i++) {
      if (!Number.isFinite(source[i])) {
        throw new TypeError(`Audio channel ${channel} contains a non-finite sample at frame ${i}.`);
      }
    }
    channels.push(filterChannel(filterChannel(source, shelf), highPass));
  }
  const weights = buffer.numberOfChannels === 1 ? [1] : [1, 1];
  const frameCount = buffer.length;
  const blockFrames = Math.max(1, Math.round(rate * 0.4));
  const shortFrames = Math.max(1, Math.round(rate * 3));
  const hopFrames = Math.max(1, Math.round(blockFrames * 0.25));

  function energy(start, end) {
    let sum = 0;
    for (let c = 0; c < channels.length; c++) {
      const data = channels[c], weight = weights[c];
      for (let i = start; i < end; i++) { const value = data[i]; sum += weight * value * value; }
    }
    return sum / Math.max(1, end - start);
  }
  function loudnessFromEnergy(value) { return -0.691 + toDb(value); }

  const blocks = [];
  for (let start = 0; start + blockFrames <= frameCount; start += hopFrames) {
    const e = energy(start, start + blockFrames);
    blocks.push({ start, energy: e, lufs: loudnessFromEnergy(e) });
  }
  if (!blocks.length) {
    const e = energy(0, frameCount);
    blocks.push({ start: 0, energy: e, lufs: loudnessFromEnergy(e) });
  }

  const absoluteGate = -70;
  const absolutePass = blocks.filter(block => block.lufs >= absoluteGate);
  const preliminaryEnergy = absolutePass.length
    ? absolutePass.reduce((sum, block) => sum + block.energy, 0) / absolutePass.length : 0;
  const relativeGate = preliminaryEnergy > 0 ? loudnessFromEnergy(preliminaryEnergy) - 10 : -80;
  const gated = absolutePass.filter(block => block.lufs >= relativeGate);
  const integratedEnergy = gated.length
    ? gated.reduce((sum, block) => sum + block.energy, 0) / gated.length : 0;
  const integrated = integratedEnergy > 0 ? loudnessFromEnergy(integratedEnergy) : null;

  const momentaryStart = Math.max(0, frameCount - blockFrames);
  const momentaryEnergy = energy(momentaryStart, frameCount);
  const momentary = momentaryEnergy > EPSILON ? loudnessFromEnergy(momentaryEnergy) : null;
  const shortStart = Math.max(0, frameCount - shortFrames);
  const shortTermEnergy = energy(shortStart, frameCount);
  const shortTerm = shortTermEnergy > EPSILON ? loudnessFromEnergy(shortTermEnergy) : null;

  const shortBlocks = [];
  const shortHop = Math.max(1, Math.round(rate));
  for (let start = 0; start + shortFrames <= frameCount; start += shortHop) {
    const e = energy(start, start + shortFrames), l = loudnessFromEnergy(e);
    if (l >= -70) shortBlocks.push({ energy: e, lufs: l });
  }
  let lra = null;
  if (shortBlocks.length) {
    // EBU-style LRA relative gate: 20 LU below the integrated programme loudness.
    // Use the already gated integrated loudness, not the mean of the short-term blocks.
    const gate = integrated === null ? -70 : Math.max(-70, integrated - 20);
    const values = shortBlocks.filter(block => block.lufs >= gate).map(block => block.lufs);
    if (values.length) lra = Math.max(0, percentile(values, 0.95) - percentile(values, 0.10));
  }

  return Object.freeze({
    integratedLufs: integrated,
    momentaryLufs: momentary,
    shortTermLufs: shortTerm,
    loudnessRangeLu: lra,
    gatedBlocks: gated.length,
    totalBlocks: blocks.length,
    sampleRate: rate,
    channels: buffer.numberOfChannels,
    durationSeconds: frameCount / rate,
    standard: "EBU R128 / ITU-R BS.1770-style K-weighted gating",
    limitations: ["Mono/stereo measurement only", "True-peak oversampling is not included"]
  });
}

function selfTest() {
  const sampleRate = 48000, length = sampleRate * 2;
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) samples[i] = 0.1 * Math.sin(2 * Math.PI * 1000 * i / sampleRate);
  const testBuffer = { numberOfChannels: 1, length, sampleRate, getChannelData: () => samples };
  const report = analyzeLoudness(testBuffer);
  const passed = Number.isFinite(report.integratedLufs) &&
    Math.abs(report.integratedLufs - (-23.3)) < 1.5 &&
    report.channels === 1 && report.totalBlocks > 0;
  return Object.freeze({ passed, integratedLufs: report.integratedLufs, expectedApproxLufs: -23.3 });
}

export const MELOVA_LUFS_METER_ENGINE = Object.freeze({
  id: "LUFS_METER_ENGINE", name: "MELOVA LUFS METER ENGINE", version: VERSION,
  analyzeLoudness, selfTest
});
