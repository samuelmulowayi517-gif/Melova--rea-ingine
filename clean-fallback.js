/* MELOVA CLEAN FALLBACK ENGINE v1.0
 * Traitement local navigateur : aucun upload, aucune clé API, aucun service tiers.
 * Secours de base (filtrage, réduction de bruit stationnaire légère, dé-click prudent,
 * compression douce et normalisation). Ne remplace pas une séparation IA avancée.
 */
export const VERSION = '1.0.0';

function biquad(input, sampleRate, type, frequency, q = 0.707) {
  const w = 2 * Math.PI * Math.min(frequency, sampleRate * 0.45) / sampleRate;
  const c = Math.cos(w), s = Math.sin(w), alpha = s / (2 * q);
  let b0,b1,b2,a0,a1,a2;
  if (type === 'highpass') { b0=(1+c)/2; b1=-(1+c); b2=(1+c)/2; a0=1+alpha; a1=-2*c; a2=1-alpha; }
  else { b0=(1-c)/2; b1=1-c; b2=(1-c)/2; a0=1+alpha; a1=-2*c; a2=1-alpha; }
  b0/=a0; b1/=a0; b2/=a0; a1/=a0; a2/=a0;
  let x1=0,x2=0,y1=0,y2=0;
  const out = new Float32Array(input.length);
  for(let i=0;i<input.length;i++){ const x=input[i]; const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2; out[i]=y; x2=x1;x1=x;y2=y1;y1=y; }
  return out;
}

function removeClicks(x, threshold=0.72) {
  const y = new Float32Array(x);
  // Répare uniquement les impulsions isolées et extrêmes : évite les coupes agressives.
  for(let i=2;i<x.length-2;i++) {
    const local=(x[i-1]+x[i+1])*0.5;
    if(Math.abs(x[i]-local)>threshold && Math.abs(x[i-1]-x[i+1])<0.08) y[i]=local;
  }
  return y;
}

function denoiseGate(x, sampleRate, amount=0.45) {
  const n=Math.min(x.length, Math.floor(sampleRate*0.35));
  let sum=0; for(let i=0;i<n;i++) sum+=x[i]*x[i];
  const rms=Math.sqrt(sum/Math.max(1,n));
  // Si le début est bruyant ou contient déjà la voix, seuil conservateur.
  const floor=Math.max(0.0018, Math.min(0.035, rms*0.42));
  const threshold=floor*(1+amount*1.8), attack=0.012, release=0.09;
  let env=0, gain=1;
  const a=Math.exp(-1/(sampleRate*attack)), r=Math.exp(-1/(sampleRate*release));
  const out=new Float32Array(x.length);
  for(let i=0;i<x.length;i++) {
    const v=Math.abs(x[i]); env=(v>env)?a*env+(1-a)*v:r*env+(1-r)*v;
    const target=env<threshold ? Math.max(0.18, env/Math.max(threshold,1e-6)) : 1;
    gain += (target-gain)*(target<gain?0.035:0.008);
    out[i]=x[i]*gain;
  }
  return out;
}

function compressAndNormalize(channels, ceiling=0.94) {
  let peak=0;
  for(const ch of channels) for(let i=0;i<ch.length;i++) {
    let v=ch[i], a=Math.abs(v), threshold=0.72;
    if(a>threshold) v=Math.sign(v)*(threshold+(a-threshold)*0.42);
    ch[i]=v; peak=Math.max(peak,Math.abs(v));
  }
  const gain=peak>0 ? Math.min(2.5,ceiling/peak) : 1;
  for(const ch of channels) for(let i=0;i<ch.length;i++) ch[i]*=gain;
}

export async function cleanAudioBuffer(buffer, options={}) {
  const sr=buffer.sampleRate;
  const settings={ highpass: options.highpass ?? 75, lowpass: options.lowpass ?? 16000,
    denoise: options.denoise ?? 0.45, declick: options.declick ?? true };
  const channels=[];
  for(let c=0;c<buffer.numberOfChannels;c++) {
    let data=new Float32Array(buffer.getChannelData(c));
    if(settings.declick) data=removeClicks(data);
    if(settings.denoise>0) data=denoiseGate(data,sr,settings.denoise);
    if(settings.highpass>0) data=biquad(data,sr,'highpass',settings.highpass);
    if(settings.lowpass>0 && settings.lowpass<sr/2) data=biquad(data,sr,'lowpass',settings.lowpass);
    channels.push(data);
  }
  compressAndNormalize(channels);
  const ctx=new OfflineAudioContext(buffer.numberOfChannels,buffer.length,sr);
  const out=ctx.createBuffer(buffer.numberOfChannels,buffer.length,sr);
  channels.forEach((ch,c)=>out.copyToChannel(ch,c));
  return out;
}

export function encodeWav(buffer) {
  const channels=buffer.numberOfChannels, frames=buffer.length, bytes=2;
  const ab=new ArrayBuffer(44+frames*channels*bytes), v=new DataView(ab);
  const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  write(0,'RIFF');v.setUint32(4,36+frames*channels*bytes,true);write(8,'WAVE');write(12,'fmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);
  v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*bytes,true);
  v.setUint16(32,channels*bytes,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,frames*channels*bytes,true);
  let p=44;for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){const s=Math.max(-1,Math.min(1,buffer.getChannelData(c)[i]));v.setInt16(p,s<0?s*32768:s*32767,true);p+=2;}
  return new Blob([ab],{type:'audio/wav'});
}
