# MELOVA REA ENGINE Bridge — V959

This package provides a Cloudflare Worker API gateway and explicit configuration diagnostics for the MELOVA REA ENGINE integration path.

## API routes

- `GET /api/health` — runtime and route health.
- `GET /api/engine/status` — configuration status.
- `GET /api/engine/diagnostics` — route and environment diagnostics.
- `POST /api/engine/initialize` — checks runtime and required service configuration.

## Deploy

1. Install Node.js and run `npm install`.
2. Authenticate with Cloudflare: `npx wrangler login`.
3. Deploy: `npm run deploy`.
4. Test the deployed Worker:
   - `GET https://YOUR-WORKER.workers.dev/api/health`
   - `GET https://YOUR-WORKER.workers.dev/api/engine/status`
   - `GET https://YOUR-WORKER.workers.dev/api/engine/diagnostics`
   - `POST https://YOUR-WORKER.workers.dev/api/engine/initialize`

## Configuration

Set `AUDIO_PROCESSING_URL` and `SEPARATION_API_URL` as Worker variables only when the corresponding HTTPS services actually exist. Store `FAL_KEY` as a secret:

`npx wrangler secret put FAL_KEY`

Never place API keys in source code, the browser, or `wrangler.toml`.

## Important integration boundary

This bridge fixes a common API-routing failure pattern by exposing explicit routes and structured 404 responses. It does **not** contain an audio DSP engine, a vocal-cleaning implementation, or a source-code patch for the current MELOVA PROGRESSION 30 application. A configured endpoint or secret is not proof of working audio processing. The initialize route now reports `initialized: false` when required configuration is missing; `gatewayLoaded: true` refers only to the Worker gateway, not the audio engine. Full integration requires the current PROGRESSION 30 source and the deployed REA ENGINE routing configuration, followed by real audio input/output tests.

## Local tests

Run `npm test` after `npm install`. Tests cover health, status, initialization honesty, and unknown-route behavior.
