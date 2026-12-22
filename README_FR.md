# MELOVA SEPARATION ENGINE OFFLINE V1

## Ce que contient ce module

- Une interface PWA en français, prévue pour Android et ordinateur.
- Un moteur de séparation voix / reste instrumental exécuté dans le navigateur avec ONNX Runtime Web.
- Détection WebGPU et tentative de repli WASM prévue par l'application de référence.
- Un cache local via Service Worker pour permettre l'utilisation hors ligne après préparation.
- Conservation du fichier original : le moteur produit une voix isolée et un instrumental résiduel.

## Limites à connaître

1. Le ZIP ne contient pas le modèle ONNX (environ 103 Mo) ni les bibliothèques runtime. Le bouton « Télécharger et préparer » les récupère depuis les dépôts officiels au premier lancement, puis les met en cache sur l'appareil.
2. Le mode hors ligne n'est disponible qu'après téléchargement complet et vérification des sept ressources dans le cache dédié MELOVA.
3. Le cache du navigateur peut être effacé par Android/Chrome ou par manque d'espace. Le module vérifie désormais les ressources dans son cache dédié et contrôle l'espace estimé avant les téléchargements volumineux. Le stockage persistant est demandé, mais n'est pas garanti.
4. Les performances dépendent fortement du téléphone, de la mémoire disponible, de Chrome et des pilotes GPU. Un téléphone peu puissant peut échouer ou être très lent.
5. Cette V1 effectue deux stems : voix et instrumental (reste du mix). Elle ne sépare pas encore la batterie, la basse, la guitare et le piano en pistes indépendantes.
6. Aucun test réel sur le téléphone cible ni sur le site MELOVA Progression 30 n'a encore été effectué. Ne pas annoncer cette fonction comme validée en production avant les essais.

## Déploiement

Le dossier doit être servi en HTTPS (Cloudflare Pages convient). Pour intégrer dans MELOVA Progression 30, copier le dossier `separation-offline/` dans le projet Pages, puis ajouter le lien de `INTEGRATION_SNIPPET.html` dans le menu Studio ou dans la rubrique « Séparer les pistes ».

Ne pas mettre les fichiers du modèle dans le ZIP Pages : le modèle est téléchargé à la demande et stocké dans le cache local de chaque utilisateur.

## Première utilisation sur Android

1. Ouvrir la route HTTPS du module dans Chrome.
2. Choisir « Télécharger et préparer le moteur local » avec une connexion Wi-Fi stable.
3. Attendre la fin des téléchargements et vérifier que les sept ressources sont présentes.
4. Ouvrir le moteur et effectuer un test avec un fichier audio court.
5. Fermer la connexion Internet et refaire un test pour vérifier le fonctionnement réellement hors ligne.

## Base technique et attribution

Le pipeline de séparation est basé sur la démonstration web BS PolarFormer de `bgkb/bs_polarformer` et sur ONNX Runtime Web. Le modèle BS PolarFormer est annoncé sous licence MIT par son dépôt Hugging Face. Les poids et le code du modèle restent attribués à leurs auteurs ; MELOVA apporte ici l'intégration, l'interface et l'orchestration locale. ONNX Runtime Web est distribué sous licence MIT.

Sources :
- https://huggingface.co/bgkb/bs_polarformer
- https://huggingface.co/bgkb/bs_polarformer/raw/main/index.html
- https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html

## Statut

Prototype d'intégration hors ligne V1 — correctif de cache et de prévalidation du stockage. Prêt pour déploiement de test uniquement ; non certifié sur Android et non validé par un test audio réel.
