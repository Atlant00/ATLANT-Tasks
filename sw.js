const cacheName="atlant-tasks-v101-"+self.registration.scope;
const urls=["./","./index.html","./style.css?v=101","./icon.png","./tasks.js?v=101","./manifest.webmanifest"].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener("install",e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete("atlant-tasks-v100-"+self.registration.scope)])));
self.addEventListener("fetch",e=>{
if(e.request.method!=="GET"||!urls.includes(e.request.url))return;
e.respondWith(fetch(e.request).then(async r=>{if(r.ok){let cache=await caches.open(cacheName);await cache.put(e.request,r.clone())}return r}).catch(async()=> (await caches.open(cacheName)).match(e.request)));
});