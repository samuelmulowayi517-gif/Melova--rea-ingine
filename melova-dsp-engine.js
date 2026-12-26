import { MELOVA_LUFS_METER_ENGINE } from "./melova-lufs-meter-engine.js";
/**
 * MELOVA DSP ENGINE V1.0.0
 * Local, deterministic Web Audio processing. No network calls or external secrets.
 */
const VERSION = "1.1.0";
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function getOfflineContext() {
  const Ctor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!Ctor) throw new Error("OfflineAudioContext is not supported by this browser.");
  return Ctor;
}


function validateOversampling(value) {
  const factor = Number(value ?? 4);
  if (![4, 8, 16].includes(factor)) throw new RangeError("True-peak oversampling factor must be 4, 8, or 16.");
  return factor;
}

// Windowed-sinc polyphase interpolation for an oversampled estimate of the
// reconstructed waveform. This is a practical browser-local meter, not a
// claim of certified BS.1770 conformance.
function createInterpolationTable(factor, radius = 4) {
  const taps = radius * 2;
  const table = [];
  for (let phase = 0; phase < factor; phase++) {
    const fraction = phase / factor;
    const coeffs = new Float64Array(taps);
    let total = 0;
    for (let t = 0; t < taps; t++) {
      const offset = t - radius + 1;
      const x = fraction - offset;
      const sinc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const normalized = Math.min(1, Math.abs(x) / radius);
      const window = 0.42 + 0.5 * Math.cos(Math.PI * normalized) + 0.08 * Math.cos(2 * Math.PI * normalized);
      const c = sinc * window;
      coeffs[t] = c;
      total += c;
    }
    for (let t = 0; t < taps; t++) coeffs[t] /= total || 1;
    table.push(coeffs);
  }
  return { table, radius, taps };
}

function measureTruePeak(buffer, options = {}) {
  if (!buffer || !Number.isInteger(buffer.numberOfChannels) || buffer.numberOfChannels < 1 ||
      !Number.isInteger(buffer.length) || buffer.length < 1 ||
      !Number.isFinite(buffer.sampleRate) || buffer.sampleRate <= 0) {
    throw new TypeError("A valid decoded AudioBuffer is required for true-peak measurement.");
  }
  const factor = validateOversampling(options.oversampling);
  const { table, radius, taps } = createInterpolationTable(factor);
  let samplePeak = 0, truePeak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    if (!samples || samples.length !== buffer.length) throw new TypeError(`Audio channel ${channel} has an invalid sample array.`);
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      if (!Number.isFinite(sample)) throw new TypeError(`Audio channel ${channel} contains a non-finite sample at frame ${i}.`);
      const absolute = Math.abs(sample);
      if (absolute > samplePeak) samplePeak = absolute;
    }
    if (samples.length < 2) {
      truePeak = Math.max(truePeak, samplePeak);
      continue;
    }
    // Include original sample instants, then estimate intermediate instants.
    truePeak = Math.max(truePeak, samplePeak);
    for (let frame = 0; frame < samples.length - 1; frame++) {
      for (let phase = 1; phase < factor; phase++) {
        const coeffs = table[phase];
        let value = 0;
        for (let tap = 0; tap < taps; tap++) {
          const sourceIndex = Math.max(0, Math.min(samples.length - 1, frame + tap - radius + 1));
          value += samples[sourceIndex] * coeffs[tap];
        }
        const absolute = Math.abs(value);
        if (absolute > truePeak) truePeak = absolute;
      }
    }
  }
  const toDb = value => 20 * Math.log10(Math.max(value, 1e-12));
  return Object.freeze({
    samplePeakDbfs: toDb(samplePeak),
    truePeakDbtp: toDb(truePeak),
    oversampling: factor,
    channels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
    method: "Windowed-sinc polyphase interpolation estimate"
  });
}

function applyPeakTrim(buffer, gainDb) {
  const gain = Math.pow(10, gainDb / 20);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  }
}


async function processBuffer(input, options = {}) {
  if (!input || !Number.isInteger(input.numberOfChannels) || !input.numberOfChannels ||
      !Number.isInteger(input.length) || input.length < 1 || !input.sampleRate) {
    throw new TypeError("A valid decoded AudioBuffer is required.");
  }
  const Offline = getOfflineContext();
  const rate = input.sampleRate;
  const output = new Offline(input.numberOfChannels, input.length, rate);
  const source = output.createBufferSource();
  source.buffer = input;

  const highPass = output.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = clamp(Number(options.highPassHz ?? 25), 10, 80);
  highPass.Q.value = 0.707;

  const compressor = output.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 12;
  compressor.ratio.value = 1.35;
  compressor.attack.value = 0.025;
  compressor.release.value = 0.18;

  const limiter = output.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 1;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;

  source.connect(highPass);
  highPass.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(output.destination);
  source.start(0);

  const rendered = await output.startRendering();
  let peak = 0;
  for (let channel = 0; channel < rendered.numberOfChannels; channel++) {
    const samples = rendered.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  }
  const peakDb = 20 * Math.log10(Math.max(peak, 1e-8));
  const ceilingDb = clamp(Number(options.peakCeilingDb ?? -1), -6, 0);
  if (peakDb > ceilingDb) {
    const gain = Math.pow(10, (ceilingDb - peakDb) / 20);
    for (let channel = 0; channel < rendered.numberOfChannels; channel++) {
      const samples = rendered.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) samples[i] *= gain;
    }
  }
  return rendered;
}


async function masterBuffer(input, options = {}) {
  if (!input || !Number.isInteger(input.numberOfChannels) || !input.numberOfChannels ||
      !Number.isInteger(input.length) || input.length < 1 || !input.sampleRate) {
    throw new TypeError("A valid decoded AudioBuffer is required.");
  }
  const Offline = getOfflineContext();
  const rate = input.sampleRate;
  const output = new Offline(input.numberOfChannels, input.length, rate);
  const source = output.createBufferSource();
  source.buffer = input;

  const mode = options.mode === "manual" ? "manual" : "auto";
  const strength = clamp(Number(options.strength ?? 45), 0, 100) / 100;
  const bassDb = clamp(Number(options.bassDb ?? 0), -4, 4) * (mode === "auto" ? 0.45 : 1);
  const trebleDb = clamp(Number(options.trebleDb ?? 0), -4, 4) * (mode === "auto" ? 0.45 : 1);
  const compression = clamp(Number(options.compression ?? (mode === "auto" ? 30 : 35)), 0, 100) / 100;
  const outputGainDb = clamp(Number(options.outputGainDb ?? 0), -6, 6);
  const ceilingDb = clamp(Number(options.peakCeilingDb ?? -1), -3, -0.3);

  const highPass = output.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = clamp(Number(options.highPassHz ?? 25), 18, 40);
  highPass.Q.value = 0.707;

  const bass = output.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 120;
  bass.gain.value = bassDb;

  const treble = output.createBiquadFilter();
  treble.type = "highshelf";
  treble.frequency.value = 8500;
  treble.gain.value = trebleDb;

  const compressor = output.createDynamicsCompressor();
  compressor.threshold.value = -18 - (compression * 8);
  compressor.knee.value = 10;
  compressor.ratio.value = 1 + compression * 3.5;
  compressor.attack.value = 0.018;
  compressor.release.value = 0.16;

  const limiter = output.createDynamicsCompressor();
  limiter.threshold.value = ceilingDb;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.09;

  const gain = output.createGain();
  gain.gain.value = Math.pow(10, outputGainDb / 20);
  source.connect(highPass);
  highPass.connect(bass);
  bass.connect(treble);
  treble.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(gain);
  gain.connect(output.destination);
  source.start(0);

  const rendered = await output.startRendering();
  const oversampling = validateOversampling(options.truePeakOversampling ?? 4);
  const truePeakBefore = measureTruePeak(rendered, { oversampling });
  const samplePeakBeforeDbfs = truePeakBefore.samplePeakDbfs;
  const truePeakCeilingDbtp = clamp(Number(options.truePeakCeilingDbtp ?? ceilingDb), -6, -0.1);
  let truePeakTrimDb = 0;
  if (truePeakBefore.truePeakDbtp > truePeakCeilingDbtp) {
    truePeakTrimDb = truePeakCeilingDbtp - truePeakBefore.truePeakDbtp;
    applyPeakTrim(rendered, truePeakTrimDb);
  }
  const truePeakAfter = measureTruePeak(rendered, { oversampling });
  let sumSquares = 0, sampleCount = 0, clipped = 0, samplePeakAfter = 0;
  for (let channel = 0; channel < rendered.numberOfChannels; channel++) {
    const samples = rendered.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      const value = samples[i];
      samplePeakAfter = Math.max(samplePeakAfter, Math.abs(value));
      sumSquares += value * value;
      sampleCount++;
      if (Math.abs(value) >= 0.999) clipped++;
    }
  }
  const rmsDb = 20 * Math.log10(Math.max(Math.sqrt(sumSquares / Math.max(sampleCount, 1)), 1e-8));
  return {
    buffer: rendered,
    report: {
      peakDbfs: 20 * Math.log10(Math.max(samplePeakAfter, 1e-8)),
      samplePeakBeforeDbfs,
      truePeakBeforeDbtp: truePeakBefore.truePeakDbtp,
      truePeakAfterDbtp: truePeakAfter.truePeakDbtp,
      truePeakOversampling: oversampling,
      truePeakCeilingDbtp,
      truePeakTrimDb,
      truePeakMethod: truePeakAfter.method,
      rmsDbfs: rmsDb,
      clippedSamples: clipped,
      sampleRate: rendered.sampleRate,
      channels: rendered.numberOfChannels,
      frames: rendered.length,
      peakCeilingDb: ceilingDb,
      mode
    }
  };
}

async function selfTest() {
  const Offline = getOfflineContext();
  const sampleRate = 8000;
  const context = new Offline(1, 800, sampleRate);
  const oscillator = context.createOscillator();
  oscillator.frequency.value = 440;
  oscillator.connect(context.destination);
  oscillator.start(0);
  const source = await context.startRendering();
  const processed = await processBuffer(source, { peakCeilingDb: -1, truePeakCeilingDbtp: -1, truePeakOversampling: 4 });
  const truePeak = measureTruePeak(processed, { oversampling: 4 });
  return {
    passed: processed.length === source.length &&
      processed.numberOfChannels === source.numberOfChannels &&
      processed.sampleRate === source.sampleRate &&
      Number.isFinite(truePeak.truePeakDbtp) &&
      truePeak.truePeakDbtp <= -0.95,
    sampleRate: processed.sampleRate,
    channels: processed.numberOfChannels,
    frames: processed.length,
    truePeakDbtp: truePeak.truePeakDbtp,
    truePeakOversampling: truePeak.oversampling
  };
}

export const MELOVA_DSP_ENGINE = Object.freeze({
  id: "DSP_ENGINE",
  name: "MELOVA DSP ENGINE",
  version: VERSION,
  runtime: "Web Audio API / OfflineAudioContext",
  processBuffer,
  masterBuffer,
  measureTruePeak,
  selfTest,
  analyzeLoudness: MELOVA_LUFS_METER_ENGINE.analyzeLoudness
});
