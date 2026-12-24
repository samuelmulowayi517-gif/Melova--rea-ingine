/*
 * MELOVA PROCESSOR REGISTRY — V2.2.0
 * Declarative registry and four-level evidence framework.
 * Legacy fields id/required/enabled/available/status/dependencies
 * remain compatible with AUTO CONFIG ENGINE V1.2.
 * No status certifies an engine without evidence of actual execution.
 */
(function (root) {
  "use strict";
  if (!root) return;
  const processors = [
  {
    "id": "MELOVA_CORE",
    "name": "MELOVA CORE",
    "version": "1.0.0",
    "required": true,
    "enabled": true,
    "available": true,
    "status": "declared",
    "dependencies": [],
    "verification": {
      "codePresence": "present_in_preproduction_package",
      "configuration": "declared",
      "connectivity": "not_tested",
      "functional": "not_certified"
    }
  },
  {
    "id": "MELOVA_ENGINE",
    "name": "MELOVA ENGINE — CENTRAL AUDIO RUNTIME",
     "version": "0.3.0",
    "required": true,
    "enabled": true,
    "available": true,
    "status": "integrated_local",
    "dependencies": ["MELOVA_CORE"],
    "verification": {
      "codePresence": "present_in_v956_index_html",
      "configuration": "web_audio_context_and_shared_master_bus_declared",
      "connectivity": "browser_runtime_requires_user_gesture_and_audio_device",
      "functional": "synthetic_offline_dsp_and_treatment_coverage_tests_added_real_media_device_test_pending"
    }
  },
  {
    "id": "AUTO_CONFIG_ENGINE",
    "name": "MELOVA AUTO CONFIG ENGINE",
    "version": "1.2.0",
    "required": true,
    "enabled": true,
    "available": true,
    "status": "integrated_local",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "present_in_preproduction_package",
      "configuration": "declared",
      "connectivity": "local_module_reference_present_remote_routes_not_fully_verified",
      "functional": "local_tests_reported_passed_remote_execution_not_certified"
    }
  },
  {
    "id": "QUALITY_CONTROL_ENGINE",
    "name": "MELOVA QUALITY CONTROL ENGINE",
    "version": "1.0.0",
    "required": true,
    "enabled": true,
    "available": true,
    "status": "integrated_local",
    "dependencies": [
      "MELOVA_CORE",
      "AUTO_CONFIG_ENGINE"
    ],
    "verification": {
      "codePresence": "present_in_preproduction_package",
      "configuration": "declared",
      "connectivity": "local_module_reference_present_remote_routes_not_fully_verified",
      "functional": "local_tests_reported_passed_remote_execution_not_certified"
    }
  },
  {
    "id": "INTELLIGENCE_ENGINE",
    "name": "MELOVA IA CORE",
    "version": "1.0.0",
    "required": false,
    "enabled": true,
    "available": true,
    "status": "local_rules_prototype",
    "implementation": "deterministic_router",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "present_in_preproduction_package",
      "configuration": "local_rules_only",
      "connectivity": "local_only",
      "functional": "prototype_not_generative_model"
    }
  },
  {
    "id": "CLEAN_FALLBACK_ENGINE",
    "name": "MELOVA CLEAN FALLBACK ENGINE",
    "version": "2.1",
    "required": false,
    "enabled": true,
    "available": true,
    "status": "integrated_local",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "present_in_preproduction_package",
      "configuration": "local_fallback_declared",
      "connectivity": "local_path_present_remote_path_not_certified",
      "functional": "requires_audio_device_tests"
    }
  },
  {
    "id": "REA_ENGINE",
    "name": "MELOVA RÉA ENGINE",
    "version": "unified-v3",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "external_worker_source_received_unverified",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "deployment": {
      "kind": "cloudflare_worker",
      "workerName": "melova-rea-engine",
      "sourceArchive": "MELOVA_REA_ENGINE_API_UNIFIEE_CORRIGE_V4.zip",
      "integratedIntoPages": false,
      "workerDeploymentVerified": false,
      "baseUrlRequiredForLiveChecks": true
    },
    "routes": [
      {
        "method": "GET",
        "path": "/health",
        "purpose": "health"
      },
      {
        "method": "GET",
        "path": "/api/version",
        "purpose": "version"
      },
      {
        "method": "GET",
        "path": "/api/engines/status",
        "purpose": "engine status"
      },
      {
        "method": "GET",
        "path": "/api/autoconfig/diagnostics",
        "purpose": "read-only diagnostics"
      },
      {
        "method": "POST",
        "path": "/api/audio/upload-url",
        "purpose": "audio upload URL; live test may incur provider/storage use"
      },
      {
        "method": "POST",
        "path": "/api/audio/separate",
        "purpose": "submit separation job; paid provider use possible"
      },
      {
        "method": "GET",
        "path": "/api/audio/separate/status",
        "purpose": "job status/result"
      }
    ],
    "verification": {
      "codePresence": "source_received_in_separate_archive",
      "configuration": "wrangler_config_and_routes_declared",
      "connectivity": "not_tested_worker_url_not_provided",
      "functional": "not_tested_no_live_fal_job_submitted",
      "security": "authentication_rate_limits_and_waf_require_follow_up_before_public_exposure"
    }
  },
  {
    "id": "DSP_ENGINE",
    "name": "MELOVA DSP ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "SEPARATION_ENGINE",
    "name": "MELOVA SEPARATION ENGINE",
    "version": "offline-v1+remote-route",
    "required": false,
    "enabled": true,
    "available": true,
    "status": "integrated_local",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "executionPaths": {
      "local": {
        "availableInPackage": true,
        "entry": "/separation-offline/index.html",
        "runtime": "ONNX Runtime Web",
        "accelerators": ["WebGPU", "WASM"],
        "mode": "two_stems_vocal_instrumental",
        "offlineAfterAssetPreparation": true,
        "assetPreparationRequired": true,
        "modelIncludedInZip": false,
        "requiredCachedAssets": 7
      },
      "remote": {
        "providerGateway": "MELOVA RÉA Worker",
        "route": "POST /api/audio/separate",
        "status": "source_and_route_declared_worker_connectivity_not_tested"
      }
    },
    "verification": {
      "codePresence": "local_module_present_in_preproduction_package",
      "configuration": "local_module_and_remote_route_declared",
      "connectivity": "local_page_get_probe_available_remote_worker_url_not_provided",
      "functional": "not_tested_no_real_audio_separation_confirmed"
    }
  },
  {
    "id": "RESTORATION_ENGINE",
    "name": "MELOVA RESTORATION ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE",
      "DSP_ENGINE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "MASTERING_ENGINE",
    "name": "MELOVA MASTERING ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE",
      "DSP_ENGINE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "STUDIO_ENGINE",
    "name": "MELOVA STUDIO ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE",
      "DSP_ENGINE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "SYNTHESIS_ENGINE",
    "name": "MELOVA SYNTHESIS ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE",
      "DSP_ENGINE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "AUDIO_INTELLIGENCE_ENGINE",
    "name": "MELOVA AUDIO INTELLIGENCE ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE",
      "INTELLIGENCE_ENGINE",
      "DSP_ENGINE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "MEDIA_ENGINE",
    "name": "MELOVA MEDIA ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  },
  {
    "id": "UNIVERSAL_EXECUTION_ENGINE",
    "name": "MELOVA UNIVERSAL EXECUTION ENGINE",
    "required": false,
    "enabled": false,
    "available": false,
    "status": "planned",
    "dependencies": [
      "MELOVA_CORE"
    ],
    "verification": {
      "codePresence": "not_confirmed_in_this_delivery",
      "configuration": "not_configured",
      "connectivity": "not_tested",
      "functional": "not_tested"
    }
  }
];
  const stages = Object.freeze([
    Object.freeze({ id: "codePresence", label: "Code presence" }),
    Object.freeze({ id: "configuration", label: "Configuration and dependencies" }),
    Object.freeze({ id: "connectivity", label: "Connectivity and real execution" }),
    Object.freeze({ id: "functional", label: "Functional validation" })
  ]);
  const registry = processors.map(function (item) {
    return Object.freeze({ ...item,
      lifecycle: Object.freeze({
        state: item.enabled === false ? "DISABLED" : (item.available === false ? "NOT_AVAILABLE" : "DECLARED"),
        operationalCertified: false,
        productionAuthorized: false
      }),
      dependencies: Object.freeze([...(item.dependencies || [])]), routes: item.routes ? Object.freeze(item.routes.map(route => Object.freeze({ ...route }))) : undefined, verification: Object.freeze({ ...(item.verification || {}) }), deployment: item.deployment ? Object.freeze({ ...item.deployment }) : undefined });
  });
  root.MELOVA_PROCESSOR_REGISTRY_VERSION = "2.3.0";
  root.MELOVA_PROCESSOR_VERIFICATION_STAGES = stages;
  root.MELOVA_PROCESSOR_REGISTRY = Object.freeze(registry);
  root.MELOVA_PROCESSOR_REGISTRY_SUMMARY = Object.freeze({
    total: registry.length,
    declared: registry.filter(item => item.status === "declared").length,
    integratedLocal: registry.filter(item => item.status === "integrated_local").length,
    planned: registry.filter(item => item.status === "planned").length,
    externalUnverified: registry.filter(item => item.status === "external_worker_source_received_unverified").length,
    productionAuthorized: false,
    governance: Object.freeze({ mode: "PREPRODUCTION_ONLY", schemaVersion: "2.3.0", evidenceRequiredForOperational: true, secretsRead: false, remoteMutationsAllowed: false, paidJobsAllowed: false })
  });
})(typeof window !== "undefined" ? window : null);
