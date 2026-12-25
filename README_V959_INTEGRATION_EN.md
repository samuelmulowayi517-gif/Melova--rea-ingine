# MELOVA PROGRESSION 30 — V959 Pages Deployment

This archive contains the Pages application at the ZIP root, including its Pages Functions and browser-side engines.

## Deploy the Pages application
Upload this ZIP to the existing MELOVA PROGRESSION 30 Cloudflare Pages project using the same deployment method and build settings already in use.

The application calls the existing RÉA Worker at:
`https://melova--rea-ingine.samuelmulowayi517.workers.dev`

## Required Worker deployment
The RÉA Worker implementation is delivered in the separate `MELOVA_REA_ENGINE_V959_WORKER_ONLY.zip` package. Deploy that Worker package separately while preserving the existing Worker name/URL.

## Secret placement
The screenshot previously supplied shows `FAL_K` configured in Pages. Cloudflare does not automatically share a Pages secret with a separate Worker. The Worker must also receive the same secret under the name `FAL_K` (or `FAL_KEY`). Do not put the key in the Pages HTML, JavaScript, or any ZIP.

## Validation
After both deployments, open MELOVA Progression 30 and run:
1. MELOVA AUTO CONFIG ENGINE
2. MELOVA CORE — Connection Test Engine
3. One real audio separation test (fal.ai usage may incur charges)

A successful route check does not certify fal authentication or audio processing. Certification requires a real audio job returning usable stems.
