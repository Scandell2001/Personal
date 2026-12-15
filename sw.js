// Cambia el número de versión cada vez que publiques cambios
const V='scandell-v73';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
const OPT=['logo.png']; // si falta en el repositorio, la app se instala igual
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(async c=>{await c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));await Promise.all(OPT.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>{})))}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('scandell-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(new URL(e.request.url).searchParams.has('_net'))return;if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
