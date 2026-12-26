# MELOVA V4 — Cloudflare Pages + R2 Worker staging package

## Pages application
The original MELOVA V4 application is preserved in `index.html`. Deploy the ZIP contents to the existing Cloudflare Pages project as before.

## New R2 Worker module
The folder `worker-r2/` contains a separate Cloudflare Worker staging implementation for:
- `POST /api/audio/upload-url`
- `PUT /api/audio/upload/:key`
- `GET /api/audio/file/:key`
- `GET /api/health`

The Worker is intentionally named `melova-rea-engine-r2-staging` to avoid overwriting the existing production Worker. Follow `worker-r2/README.md` to create the `melova-audio` R2 bucket and deploy the staging Worker.

## Important limitations
- Existing `index.html` and its current routes are preserved.
- This package does not overwrite or deploy the existing production Worker.
- R2 upload and retrieval routes are supplied, but must be deployed and tested in Cloudflare.
- fal.ai separation is NOT activated by this staging module. The exact model ID, request format, queue/status/result flow must be confirmed before enabling paid processing.
- Keep `FAL_KEY` as a Cloudflare Worker secret. Never expose it in browser code or Pages assets.
- No production deployment or live Cloudflare configuration change was performed.

## MELOVA CORE + DSP repair (preproduction)
- Added `engines/melova-core.js` and `engines/melova-dsp-engine.js`.
- MELOVA CORE registers the DSP processor and extends the existing `MELOVA_ENGINE_HUB` without replacing its historical event bus.
- DSP processing uses the browser Web Audio API and `OfflineAudioContext`; no API key or external provider is required for this local path.
- The existing Son Fin process action now calls `MELOVA_DSP_ENGINE.processBuffer()` and retains its WAV export and preview workflow.
- Use the `Tester CORE + DSP` button in the MELOVA IA CORE panel to run a local synthetic-audio self-test.
- Browser/device testing with real audio is still required. This package does not certify production readiness.


## SON FIN Professional Mastering (preproduction)
- Dedicated mastering interface is embedded in the SON FIN ENGINE.
- The DSP engine exposes `masterBuffer()` for offline local processing.
- Features: high-pass, low/high shelf EQ, compressor, peak limiter, output gain, Auto/Manual modes, preview and WAV export.
- This build reports sample peak and RMS only; integrated LUFS and oversampled true-peak compliance are not yet implemented.
- Validate with real audio in supported browsers before production deployment.

## MELOVA LUFS Meter Engine (preproduction V1.0.0)
- Added `engines/melova-lufs-meter-engine.js` as a standalone local measurement module.
- MELOVA CORE registers the LUFS meter and exposes it as `window.MELOVA_LUFS_METER_ENGINE`.
- MELOVA DSP ENGINE also exposes `analyzeLoudness()` for shared access by Son Fin, Mix, and Mastering.
- Professional Mastering now displays source and mastered Integrated, Short-Term, Momentary loudness and LRA when the input is mono/stereo.
- Measurement uses K-weighting and absolute/relative gating in an EBU R128 / ITU-R BS.1770-style implementation. Validate against certified reference files before claiming standards conformance.
- Multichannel layouts are explicitly rejected pending channel mapping. Oversampled true-peak measurement is not implemented and is not claimed.
- This is preproduction only; browser/device and reference-file validation are required before production approval.


## Mise à jour corrective LUFS V1.0.1
- Correction du seuil relatif LRA : référence au loudness intégré du programme moins 20 LU.
- Contrôle explicite des tableaux d'échantillons et des valeurs non finies.
- Les autres moteurs et interfaces du ZIP sont conservés.
- Préproduction uniquement : aucune autorisation de mise en production.

## LUFS corrective hardening V1.0.2
- Invalid/non-positive sample rates are rejected.
- Silence returns unavailable Momentary and Short-Term values rather than a fabricated finite LUFS reading.
- Run `node tests/lufs-engine-validation.mjs` in a Node.js 22+ environment to execute the included LUFS regression checks.
- This automated test suite is not a substitute for Android/desktop browser playback, certified EBU reference WAV comparisons, or true-peak validation.


MELOVA REMIX ENGINE V1.0.0: deploy the ZIP contents to staging. The new remix engine is a browser ES module at engines/melova-remix-engine.js. No secrets or Cloudflare Worker configuration are required. See MELOVA_REMIX_ENGINE_PREPRODUCTION_EN.txt.


## SON FIN True Peak Oversampling Integration V1.1.0 (preproduction)
- True Peak measurement is integrated into the existing Professional Mastering panel; it is not a separate application engine.
- Selectable 4x, 8x, or 16x windowed-sinc polyphase interpolation.
- Before/after dBTP and sample-peak readouts are displayed alongside LUFS results.
- Selectable -1.0, -1.5, or -2.0 dBTP safety ceiling.
- If the oversampled estimate exceeds the ceiling, DSP applies a uniform post-render gain trim and re-measures the output. This is a transparent global safety trim, not a look-ahead brickwall limiter.
- Run `node --experimental-default-type=module tests/true-peak-engine-validation.mjs` plus the existing validation scripts. The True Peak meter tests run in Node; full mastering self-test requires a browser with OfflineAudioContext.
- Preproduction only. Compare against official EBU/ITU reference files and validate on Android Chrome and desktop browsers before production authorization.
