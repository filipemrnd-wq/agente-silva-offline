'use strict';
importScripts('./figuras/biblioteca-10.4.3.js');
const RELEASE='12.0.0', BUILD=RELEASE+'-r1', CACHE='silva-offline-'+BUILD;
const BUILD_PREFIXES=new Map([
  ...['./app.js','./workout-lifecycle.js','./core.js','./intelligence.js','./visual-connect.js'].map(path=>[path,'// silva-build: '+BUILD+'\n']),
  ['./style.css','/* silva-build: '+BUILD+' */\n']
]);
const FIGURES=new Map(Object.values(SILVA_BUNDLED_FIGURES).flatMap(entry=>entry.frames.map(frame=>[frame.path,frame.sha256])));
const FILES=['./','./index.html','./style.css','./workout-lifecycle.js','./core.js','./intelligence.js','./visual-connect.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./849E9828-7801-4DA1-9517-59FC83E50C22.png',
  './figuras/biblioteca-10.4.3.js',
  ...FIGURES.keys()];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const responses=await Promise.all(FILES.map(async path=>{
    const request=new Request(new URL(path,self.registration.scope),{cache:'reload'});
    const response=await fetch(request);
    if(!response.ok)throw Error('Incomplete release: '+path);
    const expected=FIGURES.get(path);
    if(expected){
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer()));
      const hex=Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
      if(hex!==expected || !response.headers.get('content-type')?.startsWith('image/webp'))throw Error('Invalid figure: '+path);
    }
    if(path==='./'||path==='./index.html'){
      if(!(await response.clone().text()).includes('name="silva-build" content="'+BUILD+'"'))throw Error('HTML release mismatch');
    }
    const prefix=BUILD_PREFIXES.get(path);
    if(prefix&&!(await response.clone().text()).startsWith(prefix))throw Error('Release mismatch: '+path);
    return [request,response];
  }));
  const cache=await caches.open(CACHE);
  try{await Promise.all(responses.map(([request,response])=>cache.put(request,response)));}catch(e){await caches.delete(CACHE);throw e;}
  // Await explicit approval from existing clients.
})()));
self.addEventListener('message',event=>{
  if(event.data?.type==='SILVA_ACTIVATE'&&event.data.release===RELEASE)event.waitUntil(self.skipWaiting());
  if(event.data?.type==='SILVA_VERSION')event.ports[0]?.postMessage(RELEASE);
});
// Retain previous caches; never modify the main application record.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  if(/^visual-local\/EX-\d{4}\/(start|end)\.webp$/.test(url.href.slice(self.registration.scope.length))){event.respondWith((async()=>{const cache=await caches.open('silva-user-visual-v1');return (await cache.match(event.request))||new Response('',{status:404})})());return;}
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(event.request.mode==='navigate')return (await cache.match(new URL('./index.html',self.registration.scope)))||fetch(event.request);
    return (await cache.match(event.request))||fetch(event.request);
  })());
});
