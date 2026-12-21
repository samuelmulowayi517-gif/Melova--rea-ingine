# MELOVA RÉA ENGINE — API unifiée corrigée

Version : `unified-v2`

## Contenu
- `src/index.js` : Cloudflare Worker.
- `wrangler.toml` : configuration minimale de déploiement.
- Routes audio d'upload, séparation Demucs et suivi de tâche fal.ai.
- Diagnostic en lecture seule pour MELOVA AUTO CONFIG ENGINE.

## Routes
- `GET /health`
- `GET /api/version`
- `GET /api/engines/status`
- `GET /api/autoconfig/diagnostics`
- `POST /api/audio/upload-url`
- `POST /api/audio/separate`
- `GET /api/audio/separate/status?status_url=...`
- `GET /api/audio/separate/status?response_url=...`

## Secrets et variables Cloudflare
Configurer dans les secrets/variables du Worker :
- `FAL_KEY` : secret obligatoire, ne jamais l'inscrire dans le code.
- `FAL_MODEL_ID` : variable facultative, valeur par défaut `fal-ai/demucs`.
- `ALLOWED_ORIGIN` : variable facultative, origine autorisée de Progression 30, par exemple `https://melova-progression-30.pages.dev`.

Le diagnostic ne révèle jamais la valeur de `FAL_KEY` et ne tente pas de modifier les secrets.

## Flux de séparation
1. Le client demande une URL d'upload avec `POST /api/audio/upload-url`.
2. Le client envoie les octets audio vers `upload_url` en utilisant les en-têtes retournés.
3. Le client transmet `file_url` à `POST /api/audio/separate`.
4. Une réponse `state: queued` fournit `status_url` et `response_url`.
5. Le client interroge `status_url` jusqu'à `COMPLETED`, puis appelle le statut avec `response_url` pour récupérer les pistes.

Une réponse `state: completed` peut aussi être retournée directement si le fournisseur livre immédiatement les pistes.

## Déploiement
Depuis la racine du projet :
```bash
npx wrangler deploy
```

Après déploiement, vérifier :
```text
GET https://<worker-domain>/health
GET https://<worker-domain>/api/autoconfig/diagnostics
GET https://<worker-domain>/api/engines/status
```

## Limites connues
- Le diagnostic est une première brique en lecture seule : il vérifie la présence des paramètres et la déclaration des routes, mais ne teste pas la validité du secret auprès de fal.ai.
- Aucun secret n'est créé ou modifié automatiquement.
- Les tests de traitement audio réels doivent être effectués avec un fichier de test et peuvent consommer des crédits fal.ai.
- Le déploiement sur Cloudflare et le branchement côté interface Progression 30 restent à effectuer et à valider.
