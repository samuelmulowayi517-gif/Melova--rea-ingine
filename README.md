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
- `ALLOWED_ORIGIN` : variable à configurer pour l'utilisation depuis le navigateur, exactement `https://melova-progression-30.pages.dev`. Sans cette variable, les requêtes navigateur sont refusées et aucun CORS générique `*` n'est émis.

Le diagnostic ne révèle jamais la valeur de `FAL_KEY` et ne tente pas de modifier les secrets.

## Flux de séparation
1. Le client demande une URL d'upload avec `POST /api/audio/upload-url`.
2. Le client envoie les octets audio vers `upload_url` en utilisant les en-têtes retournés.
3. Le client transmet `file_url` à `POST /api/audio/separate` (le Worker accepte aussi `audio_url`).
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
- Le contrôle CORS limite les appels navigateur à `ALLOWED_ORIGIN`. Il ne remplace pas une authentification serveur, une limitation de débit ou les règles WAF Cloudflare : configure ces protections avant d'ouvrir le traitement payant au public.
- Aucun secret n'est créé ou modifié automatiquement.
- Les tests de traitement audio réels doivent être effectués avec un fichier de test et peuvent consommer des crédits fal.ai. Le Worker envoie `X-Fal-Store-IO: 0` pour désactiver la conservation du payload dans l'historique des requêtes fal.ai ; cela ne supprime pas les fichiers du CDN, qui peuvent rester accessibles par URL selon les règles de rétention du compte.
- Le déploiement sur Cloudflare et le branchement côté interface Progression 30 restent à effectuer et à valider.

## Sécurité avant ouverture publique
- Ne jamais placer `FAL_KEY` dans Progression 30, GitHub ou un fichier ZIP public.
- Configurer `ALLOWED_ORIGIN` avec l'origine exacte du site.
- Activer une règle de limitation de débit / WAF Cloudflare sur `/api/audio/upload-url` et `/api/audio/separate`.
- Ne pas considérer le contrôle CORS comme une authentification : les appels serveur à serveur peuvent omettre l'en-tête `Origin`.
- Les routes `/api/audio/*` peuvent consommer des crédits fal.ai. Ne pas les exposer publiquement avant d'avoir mis en place ces protections.
