const SHELL='melova-separation-shell-v1';
const ASSET_CACHE='melova-separation-assets-v1';
const ASSET_BASE='/melova-assets/';
const SOURCES={
 'engine.html':'https://huggingface.co/bgkb/bs_polarformer/raw/main/index.html',
 'ort.all.min.js':'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort.all.min.js',
 'ort-wasm-simd-threaded.wasm':'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.wasm',
 'ort-wasm-simd-threaded.mjs':'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.mjs',
 'ort-wasm-simd-threaded.jsep.wasm':'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.jsep.wasm',
 'ort-wasm-simd-threaded.jsep.mjs':'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.jsep.mjs',
 'model.onnx':'https://huggingface.co/bgkb/bs_polarformer/resolve/main/bs_polarformer_webgpu_fp16.onnx'
};
self.addEventListener('install',event=>event.waitUntil((async()=>{const c=await caches.open(SHELL);await c.addAll(['./','./manifest.webmanifest']);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(![SHELL,ASSET_CACHE].includes(k))await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(u.origin===self.location.origin&&u.pathname.startsWith(ASSET_BASE)){
  const name=u.pathname.slice(ASSET_BASE.length);const upstream=SOURCES[name];if(!upstream)return;
  event.respondWith((async()=>{const cache=await caches.open(ASSET_CACHE);const key=new Request(self.location.origin+ASSET_BASE+name);const saved=await cache.match(key);if(saved)return saved;try{const response=await fetch(upstream,{mode:'cors'});if(!response.ok)return response; if(response.type==='opaque')return response;await cache.put(key,response.clone());return response;}catch(e){return new Response('Ressource non disponible hors ligne : '+name,{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}})());return;
 }
 if(u.origin===self.location.origin&&event.request.method==='GET')event.respondWith((async()=>{const c=await caches.open(SHELL);const hit=await c.match(event.request);if(hit)return hit;try{const r=await fetch(event.request);if(r.ok&&u.pathname.endsWith('.html'))c.put(event.request,r.clone());return r;}catch{return (await c.match('./'))||new Response('Hors ligne',{status:503});}})());
});
