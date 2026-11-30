'use strict';
const RELEASE='8.1.1', CACHE='silva-offline-'+RELEASE;
const FILES=['./','./index.html','./style.css','./core.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
// One-time bridge for 8.0 clients, which have no update-approval UI.
// Never change the main record, and never force a page reload.
async function legacyBridge(){
  if(!self.registration.active||!(await caches.keys()).includes('silva-offline-8.0.0'))return false;
  return new Promise(resolve=>{
    let request;
    try{request=indexedDB.open('agente-silva-local',1);}catch(e){resolve(false);return;}
    request.onupgradeneeded=()=>request.transaction.abort();
    request.onerror=request.onblocked=()=>resolve(false);
    request.onsuccess=()=>{
      const db=request.result;let allowed=false;
      try{
        const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),read=store.get('main');
        read.onsuccess=()=>{
          const data=read.result;
          if(data===undefined){allowed=true;return;}
          if(!data||data.schemaVersion!==8||!Number.isInteger(data.revision)||!Array.isArray(data.sessions)||data.draft)return;
          store.put({release:'8.0/8.1',at:new Date().toISOString(),data},'preUpdate');allowed=true;
        };
        tx.oncomplete=()=>{db.close();resolve(allowed);};
        tx.onabort=tx.onerror=()=>{db.close();resolve(false);};
      }catch(e){db.close();resolve(false);}
    };
  });
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const responses=await Promise.all(FILES.map(async path=>{
    const request=new Request(new URL(path,self.registration.scope),{cache:'reload'});
    const response=await fetch(request);
    if(!response.ok) throw Error('Incomplete release: '+path);
    if(path==='./'||path==='./index.html'){
      if(!(await response.clone().text()).includes('name="silva-release" content="'+RELEASE+'"'))throw Error('HTML release mismatch');
    }
    if(path==='./app.js'&&!(await response.clone().text()).includes("const SILVA_RELEASE='"+RELEASE+"'"))throw Error('JS release mismatch');
    return [request,response];
  }));
  const cache=await caches.open(CACHE);
  try{await Promise.all(responses.map(([request,response])=>cache.put(request,response)));}catch(e){await caches.delete(CACHE);throw e;}
  // Only the legacy bridge may activate early; future releases retain manual approval.
  if(await legacyBridge())await self.skipWaiting();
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
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(event.request.mode==='navigate')return (await cache.match(new URL('./index.html',self.registration.scope)))||fetch(event.request);
    return (await cache.match(event.request))||fetch(event.request);
  })());
});
