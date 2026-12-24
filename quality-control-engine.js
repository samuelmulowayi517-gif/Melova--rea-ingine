/**
 * MELOVA QUALITY CONTROL ENGINE — V1.0.0
 * Read-only quality checks. No provider jobs are submitted and no secrets are read or returned.
 * Runtime: modern browsers, Cloudflare Workers, and Node.js (ES modules).
 */

export const QC_ENGINE_VERSION = "1.0.0";

const STATUS = Object.freeze({ PASS: "PASS", WARN: "WARN", FAIL: "FAIL" });
const DEFAULT_ENDPOINTS = Object.freeze([
  { id: "app-version", path: "/api/version", critical: true, expectJson: true },
  { id: "engine-readiness", path: "/api/engines/status", critical: false, expectJson: true },
  { id: "autoconfig-diagnostics", path: "/api/autoconfig/diagnostics", critical: false, expectJson: true }
]);

function safeMessage(value) {
  return String(value ?? "Unknown error")
    .replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .slice(0, 240);
}

function makeCheck(id, status, message, details = {}) {
  return { id, status, message: safeMessage(message), details };
}

function normalizeBaseUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new TypeError("The diagnostic URL must use HTTPS.");
  }
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/$/, "");
}

async function fetchWithTimeout(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method: "GET",
      headers: { accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Check declared application modules without importing or executing them. */
export function checkModuleRegistry(modules = []) {
  const checks = [];
  const seen = new Set();
  if (!Array.isArray(modules)) {
    return [makeCheck("module-registry", STATUS.FAIL, "The module registry must be an array.")];
  }

  for (const module of modules) {
    const id = typeof module?.id === "string" ? module.id.trim() : "";
    if (!id) {
      checks.push(makeCheck("module-id", STATUS.FAIL, "A module is missing an identifier."));
      continue;
    }
    if (seen.has(id)) {
      checks.push(makeCheck(`module:${id}`, STATUS.FAIL, "Duplicate module identifier."));
      continue;
    }
    seen.add(id);
    if (module.enabled === false) {
      checks.push(makeCheck(`module:${id}`, STATUS.WARN, "Module is disabled.", { required: module.required === true }));
    } else if (module.required === true && module.available === false) {
      checks.push(makeCheck(`module:${id}`, STATUS.FAIL, "Required module is unavailable."));
    } else if (module.available === false) {
      checks.push(makeCheck(`module:${id}`, STATUS.WARN, "Optional module is unavailable."));
    } else {
      checks.push(makeCheck(`module:${id}`, STATUS.PASS, "Module declaration is consistent."));
    }
  }
  if (!checks.length) checks.push(makeCheck("module-registry", STATUS.WARN, "No modules were provided for verification."));
  return checks;
}

/**
 * Analyze an already-decoded AudioBuffer. This function does not upload audio.
 * Returns peak/RMS/clipping/silence metrics per channel and globally.
 */
export function analyzeAudioBuffer(audioBuffer, options = {}) {
  if (!audioBuffer || !Number.isFinite(audioBuffer.sampleRate) ||
      !Number.isFinite(audioBuffer.length) || !Number.isFinite(audioBuffer.numberOfChannels) ||
      typeof audioBuffer.getChannelData !== "function") {
    throw new TypeError("AudioBuffer is invalid or has not been decoded.");
  }
  const clipThreshold = Number.isFinite(options.clipThreshold) ? options.clipThreshold : 0.999;
  const silenceThreshold = Number.isFinite(options.silenceThreshold) ? options.silenceThreshold : 0.0001;
  const channels = [];
  let total = 0, sumSquares = 0, peak = 0, clipped = 0, silent = 0;

  for (let channel = 0; channel < audioBuffer.numberOfChannels; channel++) {
    const data = audioBuffer.getChannelData(channel);
    let channelPeak = 0, channelSquares = 0, channelClipped = 0, channelSilent = 0;
    for (let i = 0; i < data.length; i++) {
      const sample = Number.isFinite(data[i]) ? data[i] : 0;
      const magnitude = Math.abs(sample);
      channelPeak = Math.max(channelPeak, magnitude);
      channelSquares += sample * sample;
      if (magnitude >= clipThreshold) channelClipped++;
      if (magnitude <= silenceThreshold) channelSilent++;
    }
    channels.push({
      channel,
      peak: channelPeak,
      rms: data.length ? Math.sqrt(channelSquares / data.length) : 0,
      clippedRatio: data.length ? channelClipped / data.length : 0,
      silenceRatio: data.length ? channelSilent / data.length : 1
    });
    total += data.length;
    sumSquares += channelSquares;
    peak = Math.max(peak, channelPeak);
    clipped += channelClipped;
    silent += channelSilent;
  }

  return {
    duration: audioBuffer.length / audioBuffer.sampleRate,
    sampleRate: audioBuffer.sampleRate,
    channels: audioBuffer.numberOfChannels,
    frames: audioBuffer.length,
    peak,
    rms: total ? Math.sqrt(sumSquares / total) : 0,
    clippedRatio: total ? clipped / total : 0,
    silenceRatio: total ? silent / total : 1,
    channelMetrics: channels
  };
}

/** Compare before/after metrics; this is a technical guard, not a subjective sound-quality score. */
export function compareAudioMetrics(before, after, options = {}) {
  const durationTolerance = Number.isFinite(options.durationTolerance) ? options.durationTolerance : 0.005;
  const clippingIncreaseTolerance = Number.isFinite(options.clippingIncreaseTolerance)
    ? options.clippingIncreaseTolerance : 0.0001;
  const checks = [];
  const valid = metric => metric && Number.isFinite(metric.duration) && metric.duration > 0 &&
    Number.isFinite(metric.sampleRate) && metric.sampleRate > 0 &&
    Number.isFinite(metric.peak) && Number.isFinite(metric.rms) &&
    Number.isFinite(metric.clippedRatio) && Number.isFinite(metric.silenceRatio);

  if (!valid(before) || !valid(after)) {
    return [makeCheck("audio-metrics", STATUS.FAIL, "Before/after audio metrics are missing or invalid.")];
  }

  const durationDelta = Math.abs(after.duration - before.duration) / before.duration;
  checks.push(durationDelta <= durationTolerance
    ? makeCheck("audio-duration", STATUS.PASS, "Audio duration is preserved.", { deltaRatio: durationDelta })
    : makeCheck("audio-duration", STATUS.FAIL, "Duration change exceeds the allowed tolerance.", { deltaRatio: durationDelta, tolerance: durationTolerance }));

  const clippingIncrease = after.clippedRatio - before.clippedRatio;
  checks.push(clippingIncrease <= clippingIncreaseTolerance
    ? makeCheck("audio-clipping", STATUS.PASS, "No significant increase in clipping.", { before: before.clippedRatio, after: after.clippedRatio })
    : makeCheck("audio-clipping", STATUS.FAIL, "Clipping increased after processing.", { before: before.clippedRatio, after: after.clippedRatio }));

  if (after.rms < 1e-7 && before.rms >= 1e-5) {
    checks.push(makeCheck("audio-silence", STATUS.FAIL, "The output is nearly silent although the source contains signal."));
  } else {
    checks.push(makeCheck("audio-silence", STATUS.PASS, "No complete signal loss detected.", { beforeRms: before.rms, afterRms: after.rms }));
  }

  if (after.channels !== before.channels) {
    checks.push(makeCheck("audio-channels", STATUS.WARN, "The channel count changed.", { before: before.channels, after: after.channels }));
  } else {
    checks.push(makeCheck("audio-channels", STATUS.PASS, "Channel count is preserved.", { channels: after.channels }));
  }
  return checks;
}

export function evaluateQualityGate(checks = []) {
  const list = Array.isArray(checks) ? checks : [];
  const failed = list.filter(check => check?.status === STATUS.FAIL);
  const warnings = list.filter(check => check?.status === STATUS.WARN);
  return {
    status: failed.length ? STATUS.FAIL : warnings.length ? STATUS.WARN : STATUS.PASS,
    releaseAllowed: failed.length === 0,
    failed: failed.length,
    warnings: warnings.length,
    passed: list.filter(check => check?.status === STATUS.PASS).length,
    total: list.length
  };
}

/** Read-only HTTP checks. Never sends audio, starts a provider job, or returns response bodies/secrets. */
export async function runQualityControl(options = {}) {
  const startedAt = new Date().toISOString();
  const checks = [];
  const timeoutMs = Math.min(15000, Math.max(1000, Number(options.timeoutMs) || 5000));
  let baseUrl;
  try {
    baseUrl = normalizeBaseUrl(options.baseUrl);
  } catch (error) {
    checks.push(makeCheck("base-url", STATUS.FAIL, error.message));
    return buildReport(startedAt, checks);
  }

  checks.push(makeCheck("base-url", STATUS.PASS, "Diagnostic URL is valid."));
  const endpoints = Array.isArray(options.endpoints) ? options.endpoints : DEFAULT_ENDPOINTS;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    checks.push(makeCheck("fetch-api", STATUS.FAIL, "The Fetch API is unavailable in this environment."));
    return buildReport(startedAt, checks);
  }

  for (const endpoint of endpoints) {
    const path = typeof endpoint?.path === "string" && endpoint.path.startsWith("/") ? endpoint.path : null;
    const id = typeof endpoint?.id === "string" ? endpoint.id : "endpoint-unknown";
    if (!path) {
      checks.push(makeCheck(`route:${id}`, STATUS.FAIL, "Invalid route declaration."));
      continue;
    }
    try {
      const response = await fetchWithTimeout(fetchImpl, `${baseUrl}${path}`, timeoutMs);
      let payload = null;
      if (endpoint.expectJson !== false) {
        const type = response.headers?.get?.("content-type") || "";
        if (type.includes("application/json")) payload = await response.json().catch(() => null);
      }
      if (response.ok) {
        const payloadOk = payload && typeof payload === "object" && "ok" in payload ? payload.ok !== false : true;
        checks.push(makeCheck(`route:${id}`, payloadOk ? STATUS.PASS : STATUS.WARN,
          payloadOk ? `Route is available (${response.status}).` : `Route responds but reports an unavailable service (${response.status}).`,
          { httpStatus: response.status }));
      } else if ([401, 403, 503].includes(response.status) && endpoint.critical !== true) {
        checks.push(makeCheck(`route:${id}`, STATUS.WARN, `Route is protected or a dependency is not configured (${response.status}).`, { httpStatus: response.status }));
      } else {
        checks.push(makeCheck(`route:${id}`, endpoint.critical === true ? STATUS.FAIL : STATUS.WARN,
          `Route is unavailable (${response.status}).`, { httpStatus: response.status }));
      }
    } catch (error) {
      const timedOut = error?.name === "AbortError";
      checks.push(makeCheck(`route:${id}`, endpoint.critical === true ? STATUS.FAIL : STATUS.WARN,
        timedOut ? "Request timed out." : "Connection failed or response was invalid."));
    }
  }

  if (Array.isArray(options.modules)) checks.push(...checkModuleRegistry(options.modules));
  if (options.beforeAudioMetrics || options.afterAudioMetrics) {
    checks.push(...compareAudioMetrics(options.beforeAudioMetrics, options.afterAudioMetrics, options.audioComparison));
  }
  return buildReport(startedAt, checks);
}

function buildReport(startedAt, checks) {
  const gate = evaluateQualityGate(checks);
  return {
    engine: "MELOVA QUALITY CONTROL ENGINE",
    version: QC_ENGINE_VERSION,
    startedAt,
    completedAt: new Date().toISOString(),
    ...gate,
    checks
  };
}

export const QUALITY_CONTROL_STATUS = STATUS;
