# MELOVA — prototype intégré REA v02

## Base
Le fichier HTML reprend le prototype `MELOVA_Micro_Repair_Anti_Duplication_Ordre_Integration.html` conservé comme base. Les studios et moteurs déjà présents sont gardés. Le module REA est ajouté dans la zone Studio Clips sans remplacer le Studio Clips classique.

## Vérifications effectuées
- 17 blocs JavaScript inline du fichier de base passés à `node --check` sans erreur de syntaxe.
- 308 éléments `<button>` repérés dans la base.
- 455 identifiants HTML repérés.
- Une référence de contrôle `cleanVoiceResult` est utilisée de façon optionnelle par l’audit et ne correspond pas à un élément HTML (elle n’empêche pas le chargement).
- Ces vérifications statiques ne valident pas les traitements audio sur des fichiers réels ni les connexions aux API externes.

## REA : rôle exact
REA Video analyse une vidéo existante plan par plan et prépare un rapport de reconstruction. Ce n’est pas un générateur vidéo. La création de scènes neuves/personnages dansants nécessite un moteur vidéo génératif distinct, à sélectionner et connecter.

## Activer l'analyse REA
Le dossier `rea-backend/` contient un service FastAPI qui appelle la commande officielle `rea-video decompose`. Déployer ce service sur une machine/plateforme capable d’exécuter Python et FFmpeg (pas directement dans Cloudflare Pages). Dans le module REA de la page, saisir l’URL HTTPS du service.

Exécution locale :
```bash
cd rea-backend
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8080
```

Pour la production, ajouter une authentification, des limites d’usage, une politique de conservation/suppression des fichiers et un stockage de tâches durable. Le service fourni est un pont de prototype et ne doit pas être exposé sans ces protections.

## Limites importantes
Le site Cloudflare Pages n'a pas été modifié ni déployé par ce paquet. Les API externes (séparation IA, génération vidéo, etc.) exigent leurs services, secrets et crédits. Un bouton visible ne signifie pas qu'un moteur distant est opérationnel. Les fonctions navigateur existantes doivent encore être testées sur Android avec de vrais médias.

## Source REA
https://github.com/JuneYaooo/rea-video
Commande documentée : `rea-video decompose video.mp4 -o out/video`.


## Module ajouté — MELOVA RÉA HUMOUR & VIDÉOS IA

Le module prépare un concept humoristique, un brief structuré et un découpage de storyboard exportable en JSON. Il est ajouté sans supprimer ni remplacer les fonctions existantes.

**Limite de cette version :** la génération effective des vidéos, la synthèse vocale, la synchronisation labiale et le rendu MP4 ne sont pas activés par ce module. Ils nécessitent des moteurs IA vidéo/audio dédiés, leurs identifiants et des tests d'intégration. Le résultat actuel est un brief de production, pas une vidéo générée.
