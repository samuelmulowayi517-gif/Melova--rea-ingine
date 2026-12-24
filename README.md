# MELOVA PROGRESSION 30 — V958 Corrective Preproduction Package

This package contains the MELOVA PROGRESSION 30 application, processor registry, AUTO CONFIG, QUALITY CONTROL, CONNECTION TEST, CLEAN fallback, and local separation module.

## Deployment target

This package is prepared for **Cloudflare Pages Direct Upload**, including the dashboard ZIP upload workflow.

- Keep `index.html`, `_worker.js`, `404.html`, and all `MELOVA_*` folders at the package root.
- Upload the ZIP itself using the Pages dashboard Direct Upload workflow, or extract it and upload the complete root folder.
- Do not upload only `index.html`.
- `_worker.js` uses Cloudflare Pages Advanced Mode and handles the read-only `/api/*` endpoints before forwarding all other requests to `env.ASSETS.fetch(request)`.
- The former `functions/` directory has been removed because dashboard drag-and-drop Direct Upload does not compile a Pages `functions/` directory.
- No build command is required for this prebuilt static package.

## API endpoints

- `GET /api/health`
- `GET /api/version`
- `GET /api/engines/status`
- `GET /api/autoconfig/diagnostics`

The API is read-only. It does not access secrets, change Cloudflare bindings, submit paid provider jobs, or authorize production deployment.

## V958 corrective change\n\nThe central MELOVA ENGINE initialization is now retry-safe and idempotent. Resuming an existing suspended AudioContext restores the `ready` state, refreshes media routing, and emits the ready event. Concurrent initialization requests share one initialization promise. The source playback control now calls the same guarded initialization path.\n\n## Local validation

Requirements: Node.js 18 or later.

```bash
npm test
```

## Important operational limits

- Local automated tests do not prove that the deployed Cloudflare project is serving the package correctly.
- A successful API response proves API availability only. It does not prove browser module loading, audio initialization, fal.ai authentication, or real audio processing.
- The central MELOVA ENGINE is intentionally not auto-started. Browsers generally require a user gesture to start Web Audio. Use the **Initialize Audio Engine** control in the application.
- The local separation module does not include its ONNX model or runtime assets in this ZIP. It downloads the required assets during preparation.
- RÉA remains an external, unverified service. No live Worker URL or provider job was tested in this package.
- Production deployment remains unauthorized until Cloudflare, Android, desktop-browser, and real-audio checks pass.

## Security

- No API key, `FAL_KEY`, token, or Cloudflare secret is embedded in this package.
- Diagnostic endpoints accept GET only.
- Diagnostics do not upload audio or submit paid jobs.
- No remote configuration is modified.

## V958 AUTO CONFIG / ENGINE connection

The AUTO CONFIG action now starts the central `MELOVA_ENGINE.init()` call synchronously from the user's click, before awaiting any module download. This is required because browsers gate Web Audio context resume behind a user gesture. The diagnostic waits for the real result and reports the actual engine state and error if initialization is rejected. Audio is not force-started on page load.
