# Campagne de validation — Clean + Separation

## Contrôles statiques
- [ ] `npm test`
- [ ] Vérifier que `/separation-offline/index.html` est servi en HTTPS.
- [ ] Vérifier que le registre déclare les chemins local et distant sans autoriser la production.
- [ ] Vérifier que le Connection Test utilise uniquement GET pour le module local.

## Séparation locale
- [ ] Installer le Service Worker.
- [ ] Télécharger et confirmer les sept ressources dans le cache.
- [ ] Charger le modèle ONNX sans erreur.
- [ ] Séparer un fichier court ; écouter voix et instrumental.
- [ ] Vérifier synchronisation, durée, stéréo et intégrité de l'original.
- [ ] Couper Internet et refaire une séparation.

## Compatibilité
- [ ] Chrome Android (appareil cible).
- [ ] Ordinateur Chrome.
- [ ] WebGPU.
- [ ] Repli WASM.
- [ ] Mémoire et température sur fichier long.

## Séparation distante
- [ ] Vérifier le Worker et ses routes GET de diagnostic.
- [ ] Tester le traitement distant uniquement dans un environnement de test autorisé.
- [ ] Vérifier les coûts et l'authentification côté serveur ; ne jamais exposer FAL_KEY au navigateur.

## Nettoyage
- [ ] Tester CLEAN FALLBACK localement.
- [ ] Vérifier le chemin distant de nettoyage séparément s'il est configuré.
- [ ] Comparer l'original et le rendu nettoyé.

**Règle de sortie :** aucun statut opérationnel certifié ni autorisation de production avant les tests audio réels et hors ligne.
