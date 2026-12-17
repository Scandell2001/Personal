// Cambia el número de versión cada vez que publiques cambios
const V='scandell-v102';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-192.webp','js/01-base.js','js/02-edicion.js','js/03-sucursales.js','js/04-facturas.js','js/05-clientes.js','js/06-caja-agencias.js','js/07-envios.js','js/08-ajustes-arranque.js'];
const OPT=['logo.webp','logo.png']; // si falta en el repositorio, la app se instala igual
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(async c=>{await c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));await Promise.all(OPT.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>{})))}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('scandell-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(new URL(e.request.url).searchParams.has('_net'))return;if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
