MELOVA — ÉCOSYSTÈME INTÉGRÉ V954
PROGRESSION 30 — INTÉGRATION DU NETTOYAGE VOCAL IA — SÉRIE V954

BASE DE TRAVAIL
Cette livraison reprend l'archive MELOVA V36 fournie pour la Progression 29.
Les numéros de progression (28, 29, 30...) sont distincts des versions
techniques (V952, V953, V954...). La série technique se poursuit au-delà de V952.

ÉVOLUTION V952
- Validation structurelle stricte des adresses IPv4 et IPv6 sur les routes
  publiques de suivi /api/services/track et /api/track.
- Rejet des adresses hors plage IPv4, des groupes IPv6 malformés, des zones IPv6
  et des formats ambigus avant consommation du quota D1.
- Acceptation des IPv4, IPv6 et IPv4 intégrées en IPv6 correctement formées.
- Conservation de HMAC-SHA-256, du quota de 30 consultations/minute/IP,
  des contrôles Origin/Sec-Fetch-Site et des protections héritées de V36.
- Aucun changement du schéma D1 ; aucune nouvelle migration.

CONTENU
- index.html : interface MELOVA alignée V952.
- _worker.js : Cloudflare Pages Worker / API V952.
- _headers : en-têtes de sécurité conservés.
- schema.sql et migrations/ : schéma et historique D1 0001 à 0005.
- tests/validate.mjs : validation locale automatisée, dont les cas IPv4/IPv6.
- RAPPORT_CONSOLIDATION_V952.txt et LISEZ_MOI_V952.txt.
- RAPPORT_TESTS_V952.json : résultats locaux.
- MANIFEST_SHA256.txt : empreintes SHA-256 des fichiers livrés.

CONFIGURATION CLOUDFLARE
- Binding D1 : MELOVA_DB
- Secret : MELOVA_ADMIN_TOKEN (32 caractères minimum)
- Secret : MELOVA_RATE_LIMIT_SECRET (32 caractères minimum)

VALIDATION
Depuis la racine : node tests/validate.mjs

DÉPLOIEMENT
Sauvegarder D1, vérifier bindings et secrets, déployer en préproduction puis tester
les routes de suivi avec IPv4, IPv6, IP absente, IP malformée et origine externe.
Appliquer uniquement les migrations manquantes après vérification de l'état réel.

LIMITES
Les tests D1 locaux utilisent un adaptateur simulé. Aucun déploiement distant,
test D1 réel, test de charge, audit d'intrusion ou test matériel n'a été effectué.
Les intégrations IA/audio/vidéo, paiement, SMS/GSM et sauvegarde cloud restent
à raccorder et tester. La validation IPv4/IPv6 est syntaxique et ne confirme pas
qu'une adresse est routable ou réellement attribuée au visiteur.

CORRECTION DE CONTRÔLE COMPLÉMENTAIRE
- Rejet explicite des adresses IPv6 avec un deux-points isolé en première ou dernière position.
- Deux cas négatifs supplémentaires sont couverts par tests/validate.mjs.


ÉVOLUTION V954 — NETTOYAGE VOCAL IA
- Ajout de POST /api/audio/clean dans le Worker Cloudflare.
- Le Worker lit FAL_KEY exclusivement dans env.FAL_KEY et appelle veed/clean-audio via fal.ai.
- La commande existante utilise la voix isolée Demucs comme entrée du moteur distant.
- La sortie FAL.ai est réalignée sur la fréquence et la durée de la piste vocale source avant Micro-Repair.
- En cas d'indisponibilité FAL.ai, le nettoyage local reste disponible et le rapport indique explicitement que le moteur distant n'a pas été exécuté.
- Limite provisoire : 8 Mo par fichier audio. Le fichier original reste inchangé.
- Conserver le secret Cloudflare Worker FAL_KEY ; aucun secret n'est inclus dans l'archive.
- Les routes /api/audio/separate et /api/audio/clean sont hébergées par le même Worker.
- Tests automatisés locaux : node tests/validate.mjs. Ils ne prouvent pas l'accès réel à fal.ai, les crédits ou la qualité sonore.
