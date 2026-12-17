# MELOVA RÉA ENGINE — API de séparation audio

Ce paquet remplace le déploiement Worker par une API Cloudflare Worker propre. Il expose :

- `GET /health` — vérification du Worker ;
- `POST /api/separate` — envoi d'un fichier audio public à un modèle fal.ai ;
- `GET /api/separate/status?status_url=...` — vérification d'une tâche ;
- `GET /api/separate/status?response_url=...` — récupération du résultat.

## Important avant le premier test

Le catalogue fal.ai consulté ne fournit pas de modèle Demucs actif identifié sous ce nom. Le Worker est donc un adaptateur sécurisé : il ne prétend pas intégrer Demucs à lui seul. Il faut renseigner `FAL_MODEL_ID` avec l'identifiant exact d'un modèle de séparation audio disponible dans votre compte fal.ai, puis adapter `model_input` au schéma exact de ce modèle.

Ne mettez jamais la clé FAL dans le code, dans GitHub ou dans `wrangler.toml`.

## Configuration Cloudflare

1. Créez ou ouvrez le Worker `melova-rea-engine`.
2. Importez ce dépôt GitHub ou déployez le dossier avec Wrangler.
3. Dans **Settings → Variables and Secrets**, ajoutez `FAL_KEY` comme **Secret**.
4. Définissez `FAL_MODEL_ID` comme variable avec l'identifiant exact du modèle fal.ai.
5. Vérifiez `FAL_AUDIO_INPUT_FIELD` selon le schéma du modèle. La valeur par défaut est `audio_url`.
6. Après configuration, lancez le déploiement.

## Déploiement avec Wrangler

```bash
npm install
npx wrangler secret put FAL_KEY
npx wrangler deploy
```

Le secret est demandé dans le terminal. Ne le copiez pas dans un fichier.

## Test de santé

Ouvrir dans le navigateur :

```text
https://VOTRE-WORKER.workers.dev/health
```

Réponse attendue : `{"ok":true,...}`

## Envoyer un audio

Le fichier doit être accessible au modèle via une URL HTTP(S) publique. Exemple :

```bash
curl -X POST "https://VOTRE-WORKER.workers.dev/api/separate" \
  -H "content-type: application/json" \
  -d '{"audio_url":"https://exemple.com/audio.wav"}'
```

Si le modèle exige un champ différent ou des paramètres supplémentaires, envoyez son entrée exacte dans `model_input`, par exemple :

```json
{
  "model_input": {
    "audio_url": "https://exemple.com/audio.wav"
  }
}
```

La forme de `model_input` doit correspondre au schéma du modèle fal.ai choisi. Ce paquet ne téléverse pas lui-même les fichiers audio locaux.

## Sécurité

- `FAL_KEY` doit rester un Secret Cloudflare.
- En production, remplacez `ALLOWED_ORIGIN = "*"` par le domaine exact de l'application MELOVA.
- Les URL de statut et de résultat sont limitées aux domaines fal.ai pour éviter un proxy ouvert.
