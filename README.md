# MELOVA DSP V1 — moteur de traitement audio

## Objet
Premier module logiciel autonome de traitement numérique du signal pour le compartiment
« Nettoyer la voix et le son » de MELOVA. Il fonctionne sur des échantillons audio
mono `Float32Array` dans le navigateur ou dans un environnement JavaScript compatible.

## Fonctions incluses
- Filtre passe-haut réglable pour réduire les très basses fréquences indésirables.
- Réparation prudente de pics isolés (clics/transitoires).
- Réducteur de bruit de type gate doux, avec attaque et relâchement progressifs.
- Contrôle facultatif des passages de faible niveau, à utiliser avec prudence.
- Normalisation de crête facultative.
- Rapport de traitement avec durée, étapes, crête et RMS.

## Intégration
Copier `src/melova-dsp.js` dans le projet MELOVA puis importer :

```js
import { processMelovaDSP } from "./melova-dsp.js";

const { audio: cleaned, report } = processMelovaDSP(
  monoFloat32Array,
  audioContext.sampleRate,
  {
    highPass: { enabled: true, cutoffHz: 55 },
    clickRepair: { enabled: true, strength: 0.55 },
    noiseGate: { enabled: true, thresholdDb: -48, floor: 0.72 },
    breathControl: { enabled: false },
    normalize: false
  }
);
```

Le module traite un canal mono. Pour un fichier stéréo, traiter séparément gauche et droite
avec les mêmes paramètres, puis reconstruire les deux canaux dans le conteneur audio.

## Limites et précautions
- Ce moteur est un premier DSP déterministe, pas un modèle IA ni un séparateur de sources.
- Un gate ne sait pas distinguer parfaitement un souffle d'une parole faible. Le contrôle
  des souffles est désactivé par défaut afin de préserver les fins de mots et le timbre.
- La réparation de clics est volontairement conservatrice et doit être évaluée sur des voix
  réelles avant activation par défaut.
- Il ne remplace pas encore les traitements avancés de débruitage spectral, de dé-réverbération,
  de séparation voix/instruments ou de restauration par modèle entraîné.
- Ne pas remplacer un moteur validé de production sans tests A/B, tests de non-régression
  et validation d'écoute sur plusieurs voix, musiques et niveaux de bruit.

## Tests minimum avant intégration en production
1. Voix parlée calme, voix chantée et chœurs.
2. Fins de mots, consonnes sifflantes et respirations naturelles.
3. Musique avec batterie, cymbales et instruments aigus.
4. Comparaison avant/après à volume égal.
5. Vérification de la durée, de la fréquence d'échantillonnage, des canaux et de l'absence
   de clipping ou de vibrations introduites à l'export.
