'use strict';
const CACHE='aprovacamp-static-v0140';
const OFFLINE=new URL('offline.html',self.registration.scope).href;
const AUDIO=['correct','incorrect','xp','mission','level'].map(e=>new URL('assets/audio/'+e+'.mp3',self.registration.scope).href);
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE,...AUDIO])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aprovacamp-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;if(AUDIO.includes(r.url)&&!r.headers.has('range')){e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(r.url);if(hit)return hit;const res=await fetch(r);if(res.ok)await c.put(r.url,res.clone());return res}));return}if(r.mode!=='navigate'||!r.url.startsWith(self.registration.scope))return;e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>caches.match(OFFLINE)));});
