'use strict';
const CACHE='aprovacamp-static-v0111';
const OFFLINE=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aprovacamp-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||r.mode!=='navigate'||!r.url.startsWith(self.registration.scope))return;e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>caches.match(OFFLINE)));});