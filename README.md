# MELOVA RÉA ENGINE — R2 upload gateway (staging)

This folder adds a separate Cloudflare Worker for audio upload and retrieval through the `AUDIO` R2 binding. It is deliberately named `melova-rea-engine-r2-staging` so it does not overwrite the existing Worker.

## 1. Create the bucket

```bash
npx wrangler r2 bucket create melova-audio
```

## 2. Deploy the staging Worker

From this folder:

```bash
npx wrangler deploy
```

The `wrangler.toml` binds the bucket as `AUDIO`. Set `ALLOWED_ORIGIN` to the exact Pages origin you use. Do not use `*` for a production deployment.

## 3. Verify the upload gateway

Open `https://<staging-worker-host>/api/health`. Confirm `r2_bound: true`.

The upload flow is:

1. `POST /api/audio/upload-url` with `{ "file_name": "song.mp3", "content_type": "audio/mpeg", "file_size": 12345 }`.
2. The response contains `upload_url`, `file_url`, and `headers`.
3. `PUT upload_url` with the raw audio bytes and the returned Content-Type.
4. `GET file_url` must return the uploaded audio.

## Important integration boundary

The Pages application currently expects the existing Worker to implement the fal.ai queue routes `/api/audio/separate` and `/api/audio/separate/status`. This package implements R2 upload and file retrieval only. `/api/audio/separate` intentionally returns HTTP 501 until the exact fal.ai model ID, request schema, and status/result handling are verified. It does not claim that separation is operational and does not launch paid jobs.

Do not replace the existing production Worker with this staging Worker. First validate R2 upload, then merge these routes into the existing Worker while preserving its already-working separation and status routes. Keep `FAL_KEY` in Cloudflare Worker secrets only; never put it in Pages, HTML, or this ZIP.
