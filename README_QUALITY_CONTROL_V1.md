# MELOVA QUALITY CONTROL ENGINE V1 — intégration Progression 30

Cette archive est basée sur `MELOVA_PROGRESSION30_IA_CORE_V1.zip`. Elle conserve le noyau MELOVA IA CORE et CLEAN FALLBACK V2, puis ajoute un panneau de diagnostic en lecture seule.

## Fonctions
- Contrôle des routes API critiques et facultatives.
- Rapport PASS / WARN / FAIL et indicateur `releaseAllowed`.
- Vérification de cohérence du registre de modules lorsqu'il est fourni par l'application.
- Analyse audio locale : durée, crête, RMS, écrêtage et silence.
- Aucun upload audio, aucun job payant, aucune clé API dans le navigateur.

## Installation
Déployer le contenu de cette archive selon le processus Cloudflare Pages existant. Conserver les Workers, fonctions, bindings et secrets déjà en place. Ne pas remplacer le Worker par ce module.

## Limites
Le contrôle ne garantit pas la qualité subjective du son, n'infère pas la disponibilité d'un moteur à partir de son seul nom et ne remplace pas les tests réels sur appareils et API. Aucun déploiement ni test distant n'a été effectué lors de la préparation de cette archive.
