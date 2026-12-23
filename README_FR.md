# MELOVA AUTO CONFIG ENGINE — V1.3.0

Processeur de préproduction en lecture seule pour MELOVA PROGRESSION 30. Il détecte les interfaces, contrôle les routes et les fichiers moteurs, puis valide le registre des processeurs, leur graphe de dépendances et les niveaux de preuve lorsqu'il est fourni par `window.MELOVA_PROCESSOR_REGISTRY`.

## Fonctions V1.2
- Détection des interfaces/modules présents dans la page.
- Contrôle des modules obligatoires et facultatifs.
- Validation du registre : identifiants uniques, dépendances absentes/dupliquées, cycles et preuves de validation non certifiées.
- Contrôle GET en lecture seule des routes `/api/version`, `/api/engines/status` et `/api/autoconfig/diagnostics`.
- Vérification de disponibilité des fichiers JavaScript AUTO CONFIG et QUALITY CONTROL.
- Contrôle des prérequis navigateur : HTTPS, Fetch et Web Audio.
- Rapport PASS/WARN/FAIL, porte de qualité et décision explicite `PREPRODUCTION_ONLY`.
- Transmission d'un événement de résultat au bus MELOVA ENGINE HUB.

## Sécurité et limites
- Ne lit, ne demande et n'affiche aucune clé API, FAL_KEY, variable secrète ou token.
- Ne modifie aucun binding, secret, route ou configuration Cloudflare.
- Ne crée, ne répare et n'initialise pas automatiquement de ressources serveur.
- Ne lance aucun traitement fal.ai payant et ne déploie rien.
- Les contrôles HTTP sont GET uniquement ; aucun audio n'est téléversé.
- Le registre absent entraîne un avertissement : la connectivité des processeurs ne peut alors pas être confirmée.
- Une validation locale ou de préproduction ne constitue pas une autorisation de déploiement production.

## Tests
Prérequis : Node.js 18+.

```bash
node --test MELOVA_AUTO_CONFIG_ENGINE_V1/tests/auto-config.test.mjs
node --test MELOVA_QUALITY_CONTROL_ENGINE_V1/tests/quality-control.test.mjs
```

## Étapes restantes
Déclarer le registre réel des processeurs, vérifier les routes Cloudflare en préproduction, puis tester sur Chrome Android et ordinateur et réaliser les essais audio réels.
