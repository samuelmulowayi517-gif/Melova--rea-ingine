# MELOVA RÉA ENGINE — API unifiée corrigée

Version : `unified-v3`

## Contenu
- `src/index.js` : Cloudflare Worker.
- `wrangler.toml` : configuration minimale de déploiement.
- Routes d’upload audio, séparation fal.ai/Demucs, suivi de tâche et diagnostic en lecture seule pour MELOVA AUTO CONFIG ENGINE.

## Routes
- `GET /health`
- `GET /api/version`
- `GET /api/engines/status`
- `GET /api/autoconfig/diagnostics`
- `POST /api/audio/upload-url`
- `POST /api/audio/separate`
- `GET /api/audio/separate/status?status_url=...`
- `GET /api/audio/separate/status?response_url=...`

## Configuration Cloudflare
- Ajouter `FAL_KEY` comme **Secret** du Worker (jamais dans le code, GitHub ou le ZIP).
- `FAL_MODEL_ID` est facultatif, valeur par défaut : `fal-ai/demucs`.
- Ajouter `ALLOWED_ORIGIN` comme variable avec la valeur exacte `https://melova-progression-30.pages.dev`.
- Sans `ALLOWED_ORIGIN`, les requêtes navigateur sont refusées. Aucun CORS générique `*` n’est activé.

## Flux de séparation
1. `POST /api/audio/upload-url` avec `file_name`, `content_type`, `file_size`.
2. Envoyer les octets audio vers l’`upload_url` retournée avec les en-têtes fournis.
3. `POST /api/audio/separate` avec `file_url` (ou `audio_url`).
4. Si l’état est `queued`, interroger `status_url` jusqu’à la fin.
5. Appeler le statut avec `response_url` pour récupérer les pistes.

## Déploiement
Depuis la racine : `npx wrangler deploy`. Tester ensuite `/health`, `/api/version`, `/api/autoconfig/diagnostics` et `/api/engines/status`.

## Sécurité et limites
- Le diagnostic est en lecture seule : il vérifie la présence des paramètres et les routes déclarées, mais ne valide pas la clé auprès de fal.ai.
- CORS n’est **pas** une authentification. Avant ouverture publique, configurer une authentification applicative, des limites de débit et des règles WAF Cloudflare.
- Les appels audio peuvent consommer des crédits fal.ai. Aucun secret n’est créé ou modifié automatiquement.
- Le raccordement dans l’interface Progression 30 et le déploiement effectif du Worker ne sont pas réalisés par cette archive.

## Intégration Progression 30
Le ZIP contenant le code source de MELOVA Progression 30 est nécessaire pour raccorder les appels API dans l’interface et préserver les composants existants. Cette archive contient uniquement le Worker RÉA ENGINE.
