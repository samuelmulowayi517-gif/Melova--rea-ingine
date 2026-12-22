// Exemple d'intégration dans le pipeline « Nettoyer la voix et le son ».
// Le décodage du fichier et l'encodage WAV/MP3 restent gérés par MELOVA.

import { processMelovaDSP } from "../src/melova-dsp.js";

export async function cleanMonoBuffer(audioBuffer) {
  const source = audioBuffer.getChannelData(0);
  const { audio, report } = processMelovaDSP(
    source,
    audioBuffer.sampleRate,
    {
      highPass: { enabled: true, cutoffHz: 55 },
      clickRepair: { enabled: true, strength: 0.45 },
      noiseGate: { enabled: true, thresholdDb: -50, floor: 0.78 },
      breathControl: { enabled: false },
      normalize: false
    }
  );

  const context = new OfflineAudioContext(
    1, audio.length, audioBuffer.sampleRate
  );
  const output = context.createBuffer(1, audio.length, audioBuffer.sampleRate);
  output.copyToChannel(audio, 0);

  return { audioBuffer: output, report };
}
