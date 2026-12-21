# MELOVA CLEAN FALLBACK ENGINE v1.0

## Objectif
Moteur de dépannage local pour la fonction « Nettoyer la voix et le son » lorsque les moteurs importés (API/IA) sont absents ou indisponibles.

## Fonctionnement
- Traitement dans le navigateur via Web Audio ; aucun upload, aucune dépendance API et aucune clé secrète.
- Filtre passe-haut/passe-bas, réduction conservatrice du bruit par gate adaptatif, réparation prudente d'impulsions isolées, compression douce et normalisation.
- Sortie WAV 16 bits ; original conservé.

## Essai
Servir ce dossier via HTTPS ou localhost (les modules ES ne fonctionnent pas toujours depuis `file://`), puis ouvrir `index.html`.

## Intégration dans MELOVA
Importer `cleanAudioBuffer` depuis `clean-fallback.js`. Dans l'orchestrateur de nettoyage, appeler le moteur importé en premier ; si son statut est indisponible, si la requête échoue ou expire, proposer/activer ce fallback local. Ne pas envoyer automatiquement le fichier à un autre fournisseur. Afficher clairement « Mode de secours local » et laisser l'utilisateur écouter avant/après.

Exemple :
```js
import { cleanAudioBuffer, encodeWav } from './clean-fallback.js';
const cleaned = await cleanAudioBuffer(decodedAudioBuffer);
const wavBlob = encodeWav(cleaned);
```

## Limites
Ce fallback n'est pas un modèle IA de séparation ni une restauration studio. Le gate peut atténuer les passages très faibles ; conserver l'original et offrir un aperçu A/B. Pour les artefacts complexes (réverbération, saturation, bruit variable, respiration ciblée), réessayer un moteur avancé lorsqu'il redevient disponible.
