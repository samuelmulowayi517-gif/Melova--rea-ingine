/**
 * Example registry. Replace each probe with a real, authorized health check.
 * Do not put API keys in this file or in frontend bundles.
 */
export function createConnectionRegistry({ fetchInternalHealth, fetchFalHealth } = {}) {
  return [
    {
      id: "core-auto-config",
      from: "MELOVA AUTO CONFIG ENGINE",
      to: "MELOVA CORE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/auto-config") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "core-dsp",
      from: "MELOVA CORE",
      to: "MELOVA DSP ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/dsp") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "core-intelligence",
      from: "MELOVA CORE",
      to: "MELOVA INTELLIGENCE ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/intelligence") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "core-separation",
      from: "MELOVA CORE",
      to: "MELOVA SEPARATION ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/separation") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "dsp-mastering",
      from: "MELOVA DSP ENGINE",
      to: "MELOVA MASTERING ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/mastering") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "restoration-dsp",
      from: "MELOVA RESTORATION ENGINE",
      to: "MELOVA DSP ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/restoration") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "studio-dsp",
      from: "MELOVA STUDIO ENGINE",
      to: "MELOVA DSP ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/studio") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "synthesis-studio",
      from: "MELOVA SYNTHESIS ENGINE",
      to: "MELOVA STUDIO ENGINE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/synthesis") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "core-quality-control",
      from: "MELOVA QUALITY CONTROL ENGINE",
      to: "MELOVA CORE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/quality-control") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "core-universal-execution",
      from: "MELOVA UNIVERSAL EXECUTION ENGINE",
      to: "MELOVA CORE",
      category: "internal",
      probe: () => fetchInternalHealth?.("/api/health/universal-execution") ?? { status: "NOT_TESTED", message: "Route à configurer." },
    },
    {
      id: "cloudflare-worker",
      from: "MELOVA CORE",
      to: "Cloudflare Worker API",
      category: "external",
      probe: () => fetchInternalHealth?.("/api/health/cloudflare") ?? { status: "NOT_TESTED", message: "Route Worker à configurer." },
    },
    {
      id: "fal-ai",
      from: "MELOVA SEPARATION ENGINE",
      to: "fal.ai",
      category: "external",
      probe: () => fetchFalHealth?.() ?? { status: "NOT_TESTED", message: "Contrôle fal.ai côté serveur à configurer." },
    },
  ];
}
