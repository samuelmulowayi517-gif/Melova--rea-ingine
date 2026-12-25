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
