MELOVA PROGRESSION 30 — PACKAGE LEGER
Contenu : application, registre des processeurs, AUTO CONFIG, QUALITY CONTROL,
CONNECTION TEST, fallback CLEAN et séparation locale + tests automatisés.

Déploiement Cloudflare Pages :
- Déployer le contenu de ce dossier (index.html doit être à la racine).
- Aucun build command requis pour ce package statique.
- Répertoire de sortie : / (racine du package).
- Les routes Worker externes ne sont pas créées par ce ZIP.
- Les secrets restent dans les variables protégées Cloudflare, jamais dans le code.

Contrôle local :
  npm test

Ce package ne déclare pas la production validée. Effectuer les tests en préproduction,
puis tester sur Chrome Android et ordinateur avec des fichiers audio réels.

Contrôle effectué sur cette livraison corrigée : npm test — 31 tests réussis, 0 échec.
Le contrôle de bibliothèque ajouté est une lecture seule via MelovaInstrumentLibrary.list().
