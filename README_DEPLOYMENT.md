# Cloudflare Pages Deployment — MELOVA V958

## Dashboard ZIP deployment

1. Open the existing `melova-progression-30` Pages project.
2. Create a new deployment using **Direct Upload**.
3. Upload `MELOVA_PROGRESSION30_V958_ENGINE_INIT_LINK_FIX.zip` as a ZIP asset bundle.
4. Confirm that the archive contents are deployed from their root. `index.html`, `_worker.js`, `404.html`, and the `MELOVA_*` folders must be at the root.
5. Deploy, then open the site.

This package uses the Pages Advanced Mode `_worker.js` entry point for the API. Do not remove or rename `_worker.js`.

## Post-deployment checks

Open each URL directly and confirm that it returns JSON:

- `/api/health`
- `/api/version`
- `/api/engines/status`
- `/api/autoconfig/diagnostics`

Then verify that this exact JavaScript asset is served as JavaScript, not as HTML:

`/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js`

Finally, open MELOVA PROGRESSION 30 and run AUTO CONFIG, QUALITY CONTROL, and CONNECTION TEST.

## V958 audio-engine correction\n\nThe central engine now retries a suspended AudioContext safely and restores its ready state after successful resume. Use the existing **Initialize Audio Engine** control from a direct user gesture.\n\n## Audio engine initialization

The central audio engine is loaded as part of the page, but its AudioContext remains idle until the user presses **Initialize Audio Engine**. This is expected browser behavior and must not be treated as a missing JavaScript file.

## Deployment safety

Do not add secrets to the ZIP. Keep provider keys in protected Cloudflare secrets or environment variables. Do not authorize production until the live routes, browser modules, audio input/output, and target devices have been tested.

## MELOVA RÉA Worker connection

Enter the deployed MELOVA RÉA Worker URL in the existing **Worker RÉA** URL field in the Connection Test section, then run AUTO CONFIG. AUTO CONFIG reuses that URL to check the Worker health, version, engine-status, and diagnostics routes using GET only. If no URL is entered, the report clearly marks the remote connection as NOT TESTED/WARN. No audio is uploaded and no paid provider job is submitted.

## V958 AUTO CONFIG / ENGINE connection

The **Initialize ENGINE + Run Diagnostics** action now starts the central audio engine directly from the click gesture, then waits for the actual initialization result before reporting status. Browser policy still requires this user action; page-load auto-start is intentionally not attempted.
