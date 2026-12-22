/**
 * MELOVA DSP V1 — browser-side audio repair processor
 * Copyright (c) MELOVA. Initial standalone implementation.
 *
 * Input/output: mono Float32Array, normalized approximately to [-1, 1].
 * This is a conservative DSP chain, not an AI source-separation model.
 */

const MELOVA_DSP_VERSION = "1.0.0";

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function biquadHighPass(input, sampleRate, cutoffHz = 65, q = 0.707) {
  const out = new Float32Array(input.length);
  const w0 = 2 * Math.PI * clamp(cutoffHz, 20, sampleRate * 0.4) / sampleRate;
  const cos = Math.cos(w0), sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const a0 = 1 + alpha;
  const b0 = ((1 + cos) / 2) / a0;
  const b1 = (-(1 + cos)) / a0;
  const b2 = b0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = b0*x + b1*x1 + b2*x2 - a1*y1 - a2*y2;
    out[i] = Number.isFinite(y) ? y : 0;
    x2 = x1; x1 = x; y2 = y1; y1 = out[i];
  }
  return out;
}

function movingRms(input, windowSize) {
  const out = new Float32Array(input.length);
  const w = Math.max(8, windowSize | 0);
  let sum = 0;
  const sq = new Float64Array(input.length);
  for (let i = 0; i < input.length; i++) sq[i] = input[i] * input[i];

  for (let i = 0; i < input.length; i++) {
    sum += sq[i];
    if (i >= w) sum -= sq[i - w];
    const count = Math.min(i + 1, w);
    out[i] = Math.sqrt(Math.max(0, sum / count));
  }
  return out;
}

function smoothGain(target, sampleRate, attackMs, releaseMs) {
  const out = new Float32Array(target.length);
  const attack = Math.exp(-1 / (sampleRate * attackMs / 1000));
  const release = Math.exp(-1 / (sampleRate * releaseMs / 1000));
  let current = 1;
  for (let i = 0; i < target.length; i++) {
    const coeff = target[i] < current ? attack : release;
    current = target[i] + coeff * (current - target[i]);
    out[i] = current;
  }
  return out;
}

function applyNoiseGate(input, sampleRate, settings) {
  const rms = movingRms(input, Math.round(sampleRate * settings.windowMs / 1000));
  const threshold = Math.pow(10, settings.thresholdDb / 20);
  const floor = clamp(settings.floor, 0, 1);
  const target = new Float32Array(input.length);

  for (let i = 0; i < input.length; i++) {
    const level = rms[i];
    // Soft knee avoids abrupt chopping of word endings and breaths.
    const knee = threshold * 1.8;
    if (level >= knee) target[i] = 1;
    else if (level <= threshold) target[i] = floor;
    else {
      const t = (level - threshold) / (knee - threshold);
      target[i] = floor + (1 - floor) * (t * t * (3 - 2 * t));
    }
  }

  const gain = smoothGain(target, sampleRate, settings.attackMs, settings.releaseMs);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i] * gain[i];
  return out;
}

function repairClicks(input, sampleRate, settings) {
  const out = new Float32Array(input);
  const radius = Math.max(2, Math.round(sampleRate * settings.radiusMs / 1000));
  const strength = clamp(settings.strength, 0, 1);
  if (input.length < radius * 2 + 3 || strength === 0) return out;

  // Detect isolated impulses against a local linear prediction.
  for (let i = radius; i < input.length - radius; i++) {
    const left = input[i - 1], right = input[i + 1];
    const predicted = (left + right) * 0.5;
    const deviation = Math.abs(input[i] - predicted);
    const local = Math.max(0.002, Math.abs(left) + Math.abs(right));
    if (deviation > settings.sensitivity * local && deviation > settings.minImpulse) {
      // Limit repair to a single-sample spike; do not flatten sustained consonants.
      const replacement = predicted;
      out[i] = input[i] * (1 - strength) + replacement * strength;
    }
  }
  return out;
}

function applyDeBreath(input, sampleRate, settings) {
  // Conservative low-level attenuation only. It cannot reliably distinguish
  // breath from quiet speech without a trained model or user-selected region.
  const rms = movingRms(input, Math.round(sampleRate * settings.windowMs / 1000));
  const threshold = Math.pow(10, settings.thresholdDb / 20);
  const target = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    target[i] = rms[i] < threshold ? settings.attenuation : 1;
  }
  const gain = smoothGain(target, sampleRate, settings.attackMs, settings.releaseMs);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i] * gain[i];
  return out;
}

function peakNormalize(input, ceiling = 0.98) {
  let peak = 0;
  for (let i = 0; i < input.length; i++) peak = Math.max(peak, Math.abs(input[i]));
  if (peak < 1e-9) return new Float32Array(input);
  const gain = Math.min(ceiling / peak, 1.8);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = clamp(input[i] * gain, -1, 1);
  return out;
}

function processMelovaDSP(audio, sampleRate, options = {}) {
  if (!(audio instanceof Float32Array)) {
    throw new TypeError("audio doit être un Float32Array");
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000) {
    throw new RangeError("Fréquence d'échantillonnage invalide");
  }

  const config = {
    highPass: { enabled: true, cutoffHz: 55 },
    noiseGate: {
      enabled: true, thresholdDb: -48, floor: 0.72,
      windowMs: 24, attackMs: 8, releaseMs: 115
    },
    clickRepair: {
      enabled: true, strength: 0.55, sensitivity: 3.5,
      minImpulse: 0.035, radiusMs: 0.2
    },
    breathControl: {
      enabled: false, thresholdDb: -43, attenuation: 0.88,
      windowMs: 45, attackMs: 35, releaseMs: 150
    },
    normalize: false,
    ...options,
    highPass: { enabled: true, cutoffHz: 55, ...(options.highPass || {}) },
    noiseGate: { enabled: true, thresholdDb: -48, floor: 0.72, windowMs: 24, attackMs: 8, releaseMs: 115, ...(options.noiseGate || {}) },
    clickRepair: { enabled: true, strength: 0.55, sensitivity: 3.5, minImpulse: 0.035, radiusMs: 0.2, ...(options.clickRepair || {}) },
    breathControl: { enabled: false, thresholdDb: -43, attenuation: 0.88, windowMs: 45, attackMs: 35, releaseMs: 150, ...(options.breathControl || {}) }
  };

  const safeOptions = options || {};
  let result = new Float32Array(audio);
  for (let i = 0; i < result.length; i++) if (!Number.isFinite(result[i])) result[i] = 0;
  const report = {
    engine: "MELOVA DSP",
    version: MELOVA_DSP_VERSION,
    sampleRate,
    samples: audio.length,
    durationSeconds: audio.length / sampleRate,
    stages: []
  };

  if (config.highPass?.enabled) {
    result = biquadHighPass(result, sampleRate, config.highPass.cutoffHz);
    report.stages.push("high-pass");
  }
  if (config.clickRepair?.enabled) {
    result = repairClicks(result, sampleRate, config.clickRepair);
    report.stages.push("click-repair");
  }
  if (config.noiseGate?.enabled) {
    result = applyNoiseGate(result, sampleRate, config.noiseGate);
    report.stages.push("soft-noise-gate");
  }
  if (config.breathControl?.enabled) {
    result = applyDeBreath(result, sampleRate, config.breathControl);
    report.stages.push("conservative-low-level-control");
  }
  if (config.normalize) {
    result = peakNormalize(result, config.ceiling ?? 0.98);
    report.stages.push("peak-normalization");
  }

  let peak = 0, sumSquares = 0;
  for (let i = 0; i < result.length; i++) {
    peak = Math.max(peak, Math.abs(result[i]));
    sumSquares += result[i] * result[i];
  }
  report.outputPeak = peak;
  report.outputRms = result.length ? Math.sqrt(sumSquares / result.length) : 0;
  return { audio: result, report };
}


// Browser adapter: processes every channel independently and preserves duration/sample rate/channel count.
async function processMelovaDSPBuffer(inputBuffer, options = {}) {
  if (!inputBuffer || !inputBuffer.numberOfChannels || !inputBuffer.length) throw new Error("AudioBuffer invalide");
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) throw new Error("OfflineAudioContext indisponible");
  const channels = inputBuffer.numberOfChannels, length = inputBuffer.length, sr = inputBuffer.sampleRate;
  const context = new Offline(channels, length, sr);
  const output = context.createBuffer(channels, length, sr);
  const reports = [];
  for (let c = 0; c < channels; c++) {
    const result = processMelovaDSP(new Float32Array(inputBuffer.getChannelData(c)), sr, options);
    output.copyToChannel(result.audio, c); reports.push(result.report);
  }
  return { audio: output, reports };
}
window.MELOVA_DSP_ENGINE = { version: MELOVA_DSP_VERSION, process: processMelovaDSP, processAudioBuffer: processMelovaDSPBuffer };
