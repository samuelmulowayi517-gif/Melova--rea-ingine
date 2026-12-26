/**
 * MELOVA REMIX ENGINE V1.0.0 — PREPRODUCTION
 * Rebuilds a remix from user-supplied separated vocal and instrumental stems.
 * No network calls and no automatic source-separation claim.
 */
const VERSION = "1.0.0";
const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
let vocalBuffer = null, musicBuffer = null, outputBlob = null, outputUrl = null;
const el = id => document.getElementById(id);
function status(message) { if (el("melovaRemixStatus")) el("melovaRemixStatus").textContent = message; }
function updateReady() { el("melovaRemixRender").disabled = !(vocalBuffer && musicBuffer); }
async function decodeFile(file) {
  if (!AudioContextCtor) throw new Error("Web Audio API is not supported.");
  const context = new AudioContextCtor();
  try { return await context.decodeAudioData(await file.arrayBuffer()); }
  finally { await context.close(); }
}
function toWav(buffer) {
  const channels=buffer.numberOfChannels, frames=buffer.length, dataSize=frames*channels*2;
  const array=new ArrayBuffer(44+dataSize), view=new DataView(array);
  const write=(offset,value)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
  write(0,"RIFF");view.setUint32(4,36+dataSize,true);write(8,"WAVE");write(12,"fmt ");
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);
  view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*channels*2,true);
  view.setUint16(32,channels*2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,dataSize,true);
  const data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));let offset=44;
  for(let frame=0;frame<frames;frame++)for(let channel=0;channel<channels;channel++){
    const sample=Math.max(-1,Math.min(1,data[channel][frame]));
    view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2;
  }
  return new Blob([array],{type:"audio/wav"});
}
async function render() {
  if(!vocalBuffer||!musicBuffer)throw new Error("Import both separated stems first.");
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Offline)throw new Error("OfflineAudioContext is not supported.");
  const rate=Math.max(vocalBuffer.sampleRate,musicBuffer.sampleRate);
  const duration=Math.max(vocalBuffer.duration,musicBuffer.duration);
  const context=new Offline(2,Math.ceil(duration*rate),rate);
  const master=context.createGain(),limiter=context.createDynamicsCompressor();
  limiter.threshold.value=-2;limiter.knee.value=2;limiter.ratio.value=12;
  limiter.attack.value=.003;limiter.release.value=.12;master.connect(limiter);limiter.connect(context.destination);
  const voice=context.createGain();voice.gain.value=Number(el("melovaRemixVocalGain").value)/100;
  const vocalSource=context.createBufferSource();vocalSource.buffer=vocalBuffer;
  vocalSource.connect(voice);voice.connect(master);vocalSource.start(0);
  const musicSource=context.createBufferSource();musicSource.buffer=musicBuffer;
  const low=context.createBiquadFilter(),high=context.createBiquadFilter(),music=context.createGain();
  low.type="lowshelf";low.frequency.value=140;high.type="highshelf";high.frequency.value=7000;
  const profiles={neutral:[0,0],afro:[1.2,.8],zouk:[.8,.5],rumba:[.7,.6],ndom:[1.4,.4],amapiano:[1.5,.9],hiphop:[1.2,.3],club:[1,1.2]};
  const [bass,treble]=profiles[el("melovaRemixPreset").value]||profiles.neutral;
  low.gain.value=bass;high.gain.value=treble;music.gain.value=Number(el("melovaRemixMusicGain").value)/100;
  musicSource.connect(low);low.connect(high);high.connect(music);music.connect(master);musicSource.start(0);
  const rendered=await context.startRendering();outputBlob=toWav(rendered);
  if(outputUrl)URL.revokeObjectURL(outputUrl);outputUrl=URL.createObjectURL(outputBlob);
  el("melovaRemixPreview").src=outputUrl;el("melovaRemixPlay").disabled=false;el("melovaRemixDownload").disabled=false;
  return {duration:rendered.duration,sampleRate:rendered.sampleRate,channels:rendered.numberOfChannels};
}
function bind() {
  el("melovaRemixVocal").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{vocalBuffer=await decodeFile(file);el("melovaRemixVocalName").textContent=`${file.name} · ${vocalBuffer.sampleRate} Hz`;status("Voix chargée. Importe l'accompagnement séparé.");updateReady();}
    catch(error){status("Import vocal impossible : "+error.message);}
  });
  el("melovaRemixMusic").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{musicBuffer=await decodeFile(file);el("melovaRemixMusicName").textContent=`${file.name} · ${musicBuffer.sampleRate} Hz`;status("Accompagnement chargé. Les deux stems sont prêts.");updateReady();}
    catch(error){status("Import instrumental impossible : "+error.message);}
  });
  [["melovaRemixVocalGain","melovaRemixVocalGainValue"],["melovaRemixMusicGain","melovaRemixMusicGainValue"]].forEach(([id,label])=>{
    el(id).addEventListener("input",event=>{el(label).textContent=event.target.value+"%";});
  });
  el("melovaRemixRender").addEventListener("click",async event=>{
    event.currentTarget.disabled=true;status("Rendu du remix en cours…");
    try{const result=await render();status(`Remix WAV généré · ${result.duration.toFixed(2)} s · ${result.sampleRate} Hz · ${result.channels} canaux.`);}
    catch(error){status("Rendu impossible : "+error.message);}
    finally{updateReady();}
  });
  el("melovaRemixPlay").addEventListener("click",()=>el("melovaRemixPreview").play().catch(error=>status(error.message)));
  el("melovaRemixDownload").addEventListener("click",()=>{
    if(!outputBlob||!outputUrl)return;const link=document.createElement("a");
    link.href=outputUrl;link.download="MELOVA_REMIX_STUDIO_PREPRODUCTION.wav";link.click();
  });
  window.addEventListener("beforeunload",()=>{if(outputUrl)URL.revokeObjectURL(outputUrl);});
}
window.MELOVA_REMIX_ENGINE=Object.freeze({id:"MELOVA_REMIX_ENGINE",version:VERSION,ready:true,
 capabilities:["separated-stem-rebuild","vocal-level","instrumental-eq","wav-export"],
 limitations:["automatic-source-separation-not-included","automatic-arrangement-generation-not-included"]});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
