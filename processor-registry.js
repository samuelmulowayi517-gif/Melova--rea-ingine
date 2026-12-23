/*
 * MELOVA PROCESSOR REGISTRY — V1.0.0
 * Registre déclaratif de préproduction.
 * `available` indique la présence vérifiée dans cette livraison, pas la qualité fonctionnelle complète.
 * Les processeurs futurs restent désactivés et non disponibles jusqu'à leur intégration réelle.
 */
(function (root) {
  "use strict";
  if (!root) return;

  const processors = [
    { id: "MELOVA_CORE", name: "MELOVA CORE", version: "1.0.0", required: true, enabled: true, available: true, status: "declared", dependencies: [] },
    { id: "AUTO_CONFIG_ENGINE", name: "MELOVA AUTO CONFIG ENGINE", version: "1.2.0", required: true, enabled: true, available: true, status: "integrated_local", dependencies: ["MELOVA_CORE"] },
    { id: "QUALITY_CONTROL_ENGINE", name: "MELOVA QUALITY CONTROL ENGINE", version: "1.0.0", required: true, enabled: true, available: true, status: "integrated_local", dependencies: ["MELOVA_CORE", "AUTO_CONFIG_ENGINE"] },
    { id: "INTELLIGENCE_ENGINE", name: "MELOVA IA CORE", version: "1.0.0", required: false, enabled: true, available: true, status: "local_rules_prototype", implementation: "deterministic_router", dependencies: ["MELOVA_CORE"] },
    { id: "CLEAN_FALLBACK_ENGINE", name: "MELOVA CLEAN FALLBACK ENGINE", version: "2.1", required: false, enabled: true, available: true, status: "integrated_local", dependencies: ["MELOVA_CORE"] },

    { id: "DSP_ENGINE", name: "MELOVA DSP ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE"] },
    { id: "SEPARATION_ENGINE", name: "MELOVA SEPARATION ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "DSP_ENGINE"] },
    { id: "RESTORATION_ENGINE", name: "MELOVA RESTORATION ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "DSP_ENGINE"] },
    { id: "MASTERING_ENGINE", name: "MELOVA MASTERING ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "DSP_ENGINE"] },
    { id: "STUDIO_ENGINE", name: "MELOVA STUDIO ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "DSP_ENGINE"] },
    { id: "SYNTHESIS_ENGINE", name: "MELOVA SYNTHESIS ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "DSP_ENGINE"] },
    { id: "AUDIO_INTELLIGENCE_ENGINE", name: "MELOVA AUDIO INTELLIGENCE ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE", "INTELLIGENCE_ENGINE", "DSP_ENGINE"] },
    { id: "MEDIA_ENGINE", name: "MELOVA MEDIA ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE"] },
    { id: "UNIVERSAL_EXECUTION_ENGINE", name: "MELOVA UNIVERSAL EXECUTION ENGINE", required: false, enabled: false, available: false, status: "planned", dependencies: ["MELOVA_CORE"] }
  ];

  root.MELOVA_PROCESSOR_REGISTRY = processors.map(function (item) {
    return Object.freeze({ ...item, dependencies: Object.freeze([...(item.dependencies || [])]) });
  });
  Object.freeze(root.MELOVA_PROCESSOR_REGISTRY);
})(typeof window !== "undefined" ? window : null);
