'use strict';
const RELEASE='10.4.0', BUILD=RELEASE+'-r2', CACHE='silva-offline-'+BUILD;
const FILES=['./','./index.html','./style.css','./core.js','./intelligence.js','./visual-connect.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./849E9828-7801-4DA1-9517-59FC83E50C22.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const responses=await Promise.all(FILES.map(async path=>{
    const request=new Request(new URL(path,self.registration.scope),{cache:'reload'});
    const response=await fetch(request);
    if(!response.ok) throw Error('Incomplete release: '+path);
    if(path==='./'||path==='./index.html'){
      if(!(await response.clone().text()).includes('name="silva-build" content="'+BUILD+'"'))throw Error('HTML release mismatch');
    }
    if(path==='./core.js'&&!(await response.clone().text()).includes('function reliabilityCheck('))throw Error('Core release mismatch');
    if(path==='./app.js'&&!(await response.clone().text()).includes('// silva-build: '+BUILD+'\n'))throw Error('JS release mismatch');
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
