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


RACCOURCI PERMANENT AUTO CONFIG (V3)
- Bouton flottant « ⚙️ AUTO CONFIG » accessible depuis toutes les rubriques.
- Un appui ouvre la rubrique Auto Config et lance le diagnostic existant.
- Le bouton de la liste principale des raccourcis reste également disponible.
- Le diagnostic reste en lecture/contrôle : il ne modifie pas les secrets Cloudflare,
  ne crée pas de routes Worker et ne déploie rien en production.


CORRECTIF DIAGNOSTICS — V4.1
- Les boutons AUTO CONFIG, QUALITY CONTROL et CONNECTION TEST utilisent un contrôleur
  commun avec chargement explicite des moteurs au clic.
- En cas d'échec de chargement, un message explicite est affiché dans le rapport ;
  le bouton n'est plus silencieusement inactif.
- Les tests restent en lecture seule : aucune clé, aucun secret, aucun job payant,
  aucune modification de configuration Cloudflare et aucun déploiement automatique.
- Après déploiement, tester les trois boutons sur Chrome Android et ordinateur.


CORRECTIF DIAGNOSTICS — V4.2
- Pré-vérification HTTP du fichier moteur avant chaque import dynamique.
- Résolution des moteurs depuis l'URL absolue du site (document.baseURI).
- Affichage du chemin exact et du statut HTTP si le fichier est absent (404/403/etc.).
- Détection d'une réponse HTML de fallback à la place du module JavaScript.
- Distinction entre échec réseau, fichier inaccessible et erreur d'import JavaScript.
- Aucun changement aux secrets, aux routes Worker ou aux traitements audio.
Validation locale : 31 tests automatisés réussis ; syntaxe du contrôleur vérifiée.

CORRECTIF DÉPLOIEMENT — V4.3
- Ajout de 404.html à la racine. Cloudflare Pages ne doit plus transformer une
  ressource statique manquante en réponse index.html (fallback SPA).
- Si un moteur manque réellement au répertoire publié, le navigateur recevra
  désormais une vraie réponse 404, au lieu d'une page HTML trompeuse.
- Les fichiers moteurs sont conservés à leurs chemins publics exacts dans le ZIP.
- Test automatisé supplémentaire : vérifie la présence des fichiers moteurs et
  la correspondance entre le chemin demandé par AUTO CONFIG et le fichier livré.

IMPORTANT AU DÉPLOIEMENT
- Extraire le ZIP et publier le CONTENU de son dossier racine, pas le fichier ZIP
  comme un unique document et pas uniquement index.html.
- Le répertoire de sortie Cloudflare Pages doit être la racine contenant ensemble
  index.html, 404.html et les dossiers MELOVA_*.
- Après publication, ouvrir directement le chemin du moteur AUTO CONFIG :
  /MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js
  Le résultat attendu est le code JavaScript, jamais la page d'accueil.
- Si 404 s'affiche, le fichier n'a pas été inclus dans le répertoire publié :
  corriger le répertoire de sortie / la méthode de déploiement avant de retester.
- Si le code JavaScript s'affiche, relancer AUTO CONFIG depuis l'application.


CORRECTIF CHARGEMENT MODULE — V4.4
- Le contrôleur vérifie le fichier moteur sur son URL publique canonique.
- L'import ES module utilise la même URL sans paramètre artificiel de cache.
- Les imports relatifs internes du moteur sont ainsi résolus depuis son dossier publié.
- Les erreurs distinguent le fichier absent, une réponse HTML et une dépendance de module
  qui ne se charge pas.
- La version déclarée dans l'en-tête du moteur est alignée sur V1.3.0.
- Le moteur reste en diagnostic préproduction, lecture seule : aucune clé ou ressource
  Cloudflare n'est modifiée et aucun déploiement n'est déclenché.

VALIDATION V4.4
- Tests automatisés : npm test — 34 tests réussis, 0 échec.
- Cette validation couvre les fichiers et les chemins dans le ZIP ; elle ne remplace
  pas le test du chargement réel après publication sur Cloudflare Pages.
