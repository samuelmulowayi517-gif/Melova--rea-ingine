# MELOVA CONNECTION TEST ENGINE V1

## Contenu
- `src/connection-test-engine.js` : moteur de tests, rapport PASS/WARNING/BLOCKED/NOT_TESTED.
- `src/connection-registry.example.js` : registre d'exemple des connexions internes et externes.
- `tests/smoke-test.mjs` : test de fumée Node.js.

## Sécurité
- Mode lecture seule : aucun déploiement, aucune modification de configuration.
- Ne placez jamais FAL_KEY, jeton ou secret dans le navigateur, dans le registre ou dans le rapport.
- Le contrôle fal.ai doit être réalisé par un endpoint serveur/Cloudflare Worker qui utilise le secret stocké dans les variables chiffrées.
- Un test absent retourne NOT_TESTED, jamais PASS.
- `productionAllowed` ne devient vrai que si toutes les connexions fournies retournent PASS. Cette valeur est informative et ne remplace pas le verrou de production existant.

## Intégration
1. Copier `src/connection-test-engine.js` dans le dépôt MELOVA.
2. Adapter `connection-registry.example.js` aux vraies routes existantes.
3. Implémenter les fonctions `fetchInternalHealth` et `fetchFalHealth` côté serveur ou via des endpoints de santé autorisés.
4. Relier le rapport au tableau de bord MELOVA CORE / QUALITY CONTROL.
5. Exécuter `node tests/smoke-test.mjs` dans un environnement Node compatible ES modules.

## Limite de cette livraison
Ce paquet est un module d'intégration prêt à adapter. Il n'est pas encore fusionné dans le site déployé : le ZIP source actuel de MELOVA PROGRESSION 30 est nécessaire pour raccorder les vrais fichiers, routes et interfaces sans écraser les composants validés.
