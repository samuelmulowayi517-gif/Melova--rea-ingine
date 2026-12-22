# MELOVA QUALITY CONTROL ENGINE — V1.0.0

Premier prototype du processeur de contrôle qualité MELOVA. Cette livraison est un module autonome et additif : elle ne remplace aucun fichier de MELOVA PROGRESSION 30 et ne modifie pas le Worker de production.

## Fonctions V1

- Contrôle en lecture seule des routes HTTP déclarées (GET uniquement).
- Vérification d'un registre de modules : identifiants dupliqués, modules requis absents, modules facultatifs indisponibles.
- Analyse de mesures audio issues d'un `AudioBuffer` déjà décodé : durée, fréquence, canaux, crête, RMS, écrêtage et silence.
- Comparaison avant/après : dérive de durée, augmentation d'écrêtage, disparition du signal et changement de canaux.
- Porte de validation : un contrôle critique en échec interdit la validation.
- Les routes protégées ou dépendances absentes peuvent être signalées en avertissement si elles ne sont pas critiques.

## Sécurité et limites

- Aucun fichier audio n'est envoyé par le moteur de contrôle.
- Aucun traitement fal.ai n'est déclenché ; aucun crédit n'est consommé.
- Le module ne lit pas `FAL_KEY`, les secrets Cloudflare ou les tokens administrateur.
- Aucun secret n'est inclus dans le rapport.
- Les vérifications HTTP utilisent exclusivement GET.
- Les mesures audio sont des contrôles techniques ; elles ne remplacent pas une écoute comparative humaine ni un test sur appareil réel.
- Ce module n'est pas encore raccordé à l'interface ni aux routes de production de MELOVA PROGRESSION 30.

## Tests locaux

Prérequis : Node.js 18 ou supérieur.

```bash
node --test tests/quality-control.test.mjs
```

## Intégration prévue

1. Ajouter `engines/quality-control/quality-control-engine.js` au dépôt MELOVA RÉA ENGINE.
2. Ajouter les tests dans `tests/`.
3. Raccorder ensuite le rapport à MELOVA CORE et à MELOVA AUTO CONFIG ENGINE.
4. Exécuter les tests locaux, puis tests Cloudflare en environnement de préproduction.
5. Ne pas autoriser la publication tant que les contrôles critiques et les essais réels ne sont pas réussis.

La présente V1 est intégrée à l’interface locale de MELOVA PROGRESSION 30 et reste un prototype testable ; cette intégration ne constitue pas une validation de la production.
