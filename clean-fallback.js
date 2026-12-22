/* MELOVA CLEAN FALLBACK ENGINE v2.0
 * Nettoyage local prudent : aucune API, aucun upload, aucune clé.
 * Préserve l'original et retourne un nouvel AudioBuffer.
 */
export const VERSION = '2.0.0';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function biquad(input,sr,type,frequency,q=.707){
 const w=2*Math.PI*clamp(frequency,10,sr*.48)/sr,c=Math.cos(w),sn=Math.sin(w),alpha=sn/(2*q);
 let b0,b1,b2,a0,a1,a2;
 if(type==='highpass'){b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 else{b0=(1-c)/2;b1=1-c;b2=(1-c)/2;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;
 let x1=0,x2=0,y1=0,y2=0;const out=new Float32Array(input.length);
 for(let i=0;i<input.length;i++){const x=input[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;out[i]=y;x2=x1;x1=x;y2=y1;y1=y;}
 return out;
}
function repairImpulses(x,sr){
 const y=new Float32Array(x),radius=Math.max(2,Math.round(sr*.00035));
 for(let i=radius;i<x.length-radius;i++){
  const left=x[i-1],right=x[i+1],mid=(left+right)*.5;
  if(Math.abs(x[i]-mid)>.88&&Math.abs(left-right)<.12&&Math.abs(x[i])>Math.max(.72,Math.abs(mid)*3)){
   for(let k=0;k<=radius*2;k++){const ix=i-radius+k,t=k/(radius*2);y[ix]=x[i-radius]*(1-t)+x[i+radius]*t;}i+=radius;
  }
 }
 return y;
}
export async function cleanAudioBuffer(buffer,options={}){
 const sr=buffer.sampleRate,length=buffer.length,count=buffer.numberOfChannels;
 if(!length||!count)throw new Error('Audio vide ou invalide.');
 const amount=clamp(Number(options.denoise??.28),0,.65);
 let channels=Array.from({length:count},(_,c)=>repairImpulses(new Float32Array(buffer.getChannelData(c)),sr));
 const frame=Math.max(128,Math.floor(sr*.02)),energies=[];
 for(let start=0;start<length;start+=frame){let sum=0,n=0;for(const ch of channels)for(let i=start;i<Math.min(length,start+frame);i++){sum+=ch[i]*ch[i];n++;}energies.push(Math.sqrt(sum/Math.max(1,n)));}
 energies.sort((a,b)=>a-b);const floor=energies[Math.floor((energies.length-1)*.2)]||0;
 if(amount>0&&floor>.00035){
  const hop=Math.max(128,Math.floor(sr*.012)),frames=Math.ceil(length/hop),env=new Float32Array(frames);
  for(let f=0;f<frames;f++){let sum=0,n=0;for(const ch of channels)for(let i=f*hop;i<Math.min(length,(f+1)*hop);i++){sum+=ch[i]*ch[i];n++;}env[f]=Math.sqrt(sum/Math.max(1,n));}
  const threshold=floor*(1.35+amount*.8),minGain=1-amount*.38;let smooth=1;const gains=new Float32Array(frames),attack=Math.exp(-hop/(sr*.035)),release=Math.exp(-hop/(sr*.18));
  for(let f=0;f<frames;f++){const target=env[f]<threshold?1-(1-minGain)*clamp((threshold-env[f])/threshold,0,1):1;const coeff=target<smooth?attack:release;smooth=target+(smooth-target)*coeff;gains[f]=smooth;}
  for(const ch of channels)for(let i=0;i<length;i++){const f=Math.min(frames-1,Math.floor(i/hop)),t=(i%hop)/hop;ch[i]*=gains[f]*(1-t)+gains[Math.min(frames-1,f+1)]*t;}
 }
 const hp=clamp(Number(options.highpass??55),20,Math.min(180,sr*.12)),lp=Math.min(Number(options.lowpass??Math.min(18000,sr*.46)),sr*.48);
 if(hp>0)channels=channels.map(ch=>biquad(ch,sr,'highpass',hp));
 if(lp>0&&lp<sr/2)channels=channels.map(ch=>biquad(ch,sr,'lowpass',lp));
 let peak=0;for(const ch of channels)for(let i=0;i<length;i++){const v=ch[i],a=Math.abs(v);ch[i]=a>.88?Math.sign(v)*(.88+(a-.88)*.55):v;peak=Math.max(peak,Math.abs(ch[i]));}
 const gain=peak>0?Math.min(1.35,.94/peak):1;
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
 if(!Offline)throw new Error('OfflineAudioContext indisponible.');
 const ctx=new Offline(count,length,sr),out=ctx.createBuffer(count,length,sr);
 channels.forEach((ch,c)=>{for(let i=0;i<length;i++)ch[i]*=gain;out.copyToChannel(ch,c);});
 return out;
}
export function encodeWav(buffer){
 const channels=buffer.numberOfChannels,frames=buffer.length,bytes=2,ab=new ArrayBuffer(44+frames*channels*bytes),v=new DataView(ab);
 const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
 write(0,'RIFF');v.setUint32(4,36+frames*channels*bytes,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*bytes,true);v.setUint16(32,channels*bytes,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,frames*channels*bytes,true);
 let p=44;for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){const x=clamp(buffer.getChannelData(c)[i],-1,1);v.setInt16(p,x<0?x*32768:x*32767,true);p+=2;}return new Blob([ab],{type:'audio/wav'});
}
