# MELOVA V4 — Cloudflare Pages package

This package places the application at the web root as `index.html`, so Cloudflare Pages can serve it as the site homepage.

## Deploy
1. Extract this ZIP on a computer, or use Cloudflare Pages direct upload with this ZIP if the dashboard accepts ZIP uploads.
2. Deploy the folder contents to the existing MELOVA Pages project.
3. Open the resulting `https://<your-project>.pages.dev/` address in Chrome.

## Android note
Opening an HTML file from a ZIP is not the same as opening a website. Some Android file managers show HTML as text and do not offer Chrome. For reliable use on Android, serve this package through Cloudflare Pages and open the HTTPS address in Chrome.

## Scope and limitations
- The original MELOVA V4 HTML application is preserved as `index.html`; this package does not fabricate missing backend services.
- Remote audio processing still requires the correctly configured MELOVA RÉA Worker and provider credentials on the server.
- This package does not certify fal.ai connectivity, ONNX model availability, Worker routes, or production audio processing.
- No Cloudflare deployment was performed as part of packaging.


## Enrichment 1.3.3
- Added a dedicated Retry button inside the MELOVA AUTO CONFIG panel; it reruns the exact same safe diagnostic as the primary button.
- Both controls are disabled during a run and re-enabled in `finally`, preventing overlapping diagnostic runs.
- Retry does not deploy, modify Cloudflare settings, expose secrets, or launch paid provider jobs.

## Enrichment 1.3.2
- AUTO CONFIG now attempts to initialize the local MELOVA Web Audio engine after the user presses the diagnostic button.
- The report verifies the actual AudioContext state (`running`), the engine state, and the master audio bus.
- Audio initialization is retry-safe: failed startup cleans up the partial context so a later user retry can work.
- This remains a Pages-only package. It does not include the MELOVA RÉA Worker source and does not verify provider authentication or execute paid fal.ai jobs.
- Keep `FAL_KEY` and all provider credentials in Cloudflare Worker secrets; never place them in this ZIP or browser code.


MELOVA 1.3.5 — MICRO-REPAIR LIVE WAVEFORM
- Added an audio playback control directly in Micro-Repair.
- The waveform displays a vertical playhead synchronized to audio currentTime.
- Optional auto-follow scrolls the visible waveform during playback while preserving zoom and selection.
- Playback source refreshes after loading, applying edits, or undoing.
- Existing selection, copy, cut, paste, undo, export, and source-preservation logic retained.


MELOVA RÉA HUMOUR & VIDEOS IA — SYNCHRONISATION V01
- Integrated the standalone HUMOUR & VIDEOS IA creative brief/storyboard module from MELOVA_REA_HUMOUR_VIDEOS_IA_v01 into the newer MELOVA V4 1.3.5 package.
- The latest Micro-Repair editor, live waveform/playhead, selection, undo and export code remains the target base and was not replaced by the older REA prototype.
- The humour module is appended as an independent section and exports a local JSON production brief.
- Video generation, voice generation, lip-sync and final MP4 rendering are not activated by this synchronization; they still require dedicated connected engines and validation.
- No Worker, Cloudflare setting, API secret, paid provider job, or production deployment was changed.

MICRO-REPAIR VOICE-ONLY SILENCE REQUIREMENT — NOT YET IMPLEMENTED BY THIS MERGE
- This package synchronization preserves the current Micro-Repair implementation. It does not claim to have corrected the reported vocal-only silence behavior.
- That audio-processing correction requires a separate code change and functional tests with separated vocal/instrument stems.


## V03 — Separation Worker route correction
- Default Worker hostname corrected to `https://melova-rea-engine.samuelmulowayi517.workers.dev`.
- If your deployed Worker uses a different Cloudflare account subdomain, override `window.MELOVA_REA_API_BASE` before the separation script runs.
- Required Worker routes: `POST /api/audio/upload-url`, `POST /api/audio/separate`, and `GET /api/audio/separate/status`.
- A Pages ZIP cannot create or deploy the separate Worker. Deploy the Worker separately and keep `FAL_KEY` in Worker secrets.
