# MELOVA AUTO CONFIG API — V1

API autonome pour Cloudflare Pages Functions. Aucun compte OpenAI, aucune clé API et aucun service externe ne sont nécessaires.

## Routes

- `GET /api/auto-config/health` — état dynamique de l'API, horodatage et identifiant de requête.
- `GET /api/auto-config/routes` — inventaire des routes exposées.
- `POST /api/auto-config/diagnose` — vérifie réellement les chemins locaux fournis et détecte notamment une réponse HTML renvoyée à la place d'un fichier JavaScript.

## Intégration

Copier le dossier `functions/` à la racine du projet MELOVA PROGRESSION 30, sans remplacer les fichiers existants. Cloudflare Pages détecte automatiquement les fonctions dans ce dossier.

Tester ensuite :

```bash
curl https://VOTRE-SITE.pages.dev/api/auto-config/health
curl https://VOTRE-SITE.pages.dev/api/auto-config/routes
curl -X POST https://VOTRE-SITE.pages.dev/api/auto-config/diagnose \
  -H 'content-type: application/json' \
  -d '{"targets":["/MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js"]}'
```

Le diagnostic vérifie uniquement les chemins transmis : il ne prétend pas réparer automatiquement un fichier. La V1 n'effectue aucune écriture, aucun déploiement et aucune modification de secrets.

## Tests locaux du contrat API

Nécessite Node.js 18 ou plus :

```bash
npm test
```

Les tests locaux valident le contrat des routes et la validation des entrées. Le test HTTP réel doit être effectué après déploiement sur Cloudflare Pages.
