// Service worker: guarda la página y lo que se va viendo para usarlo sin internet, y abre al tiro con lo guardado.
// - Páginas (index.html y zh/index.html): primero internet, pero si no responde en 3 segundos (o no hay señal), lo guardado.
// - Archivos propios (JS, CSS, datos, imágenes): lo guardado primero, y por detrás se pide la versión del servidor para la próxima vez
//   (sin cache:'no-cache': el navegador pregunta con If-Modified-Since / ETag y, si no cambió, el servidor responde 304 sin reenviarlo).
// - Si por detrás llega un archivo distinto, se avisa a las páginas abiertas («Hay una versión nueva del itinerario · Recargar»)
//   y se revisan todos los archivos guardados, para que la próxima carga tenga la versión nueva completa.
// En la primera visita la página envía la lista de archivos que cargó (js/features/offline.js), así no hay que mantener una lista aquí.
const SHELL = 'europa27-shell-v4', RT = 'europa27-datos-v1';
const SHELL_URLS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/layers.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/layers-2x.png'];

// Guarda las direcciones que aún no están en la caché (las ya guardadas se actualizan solas al usarlas)
const cacheAll = urls => caches.open(SHELL).then(c => Promise.allSettled(urls.map(async u => { if(!(await c.match(u))) await c.add(u); })));

self.addEventListener('install', e => {
  e.waitUntil(cacheAll(SHELL_URLS).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== RT).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if(e.data && e.data.type === 'precache' && Array.isArray(e.data.urls))
    e.waitUntil(cacheAll(e.data.urls.filter(u => new URL(u).origin === location.origin)));
});

const FRESH = /api\.open-meteo\.com/;  // el clima: primero internet, si no hay, lo último guardado
const NAV_TIMEOUT = 3000;

// ¿Cambió el archivo? Se compara el contenido (no la fecha: cada publicación cambia la fecha de todos los archivos)
async function differs(a, b){
  if(!a || !b) return false;
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  if(x.byteLength !== y.byteLength) return true;
  const [hx, hy] = await Promise.all([crypto.subtle.digest('SHA-1', x), crypto.subtle.digest('SHA-1', y)]);
  const u = new Uint8Array(hx), v = new Uint8Array(hy);
  return u.some((n, i) => n !== v[i]);
}

// Aviso a las páginas abiertas y revisión de todo lo guardado
let checked = 0;
async function newVersion(){
  (await self.clients.matchAll({type:'window'})).forEach(c => c.postMessage({type:'update'}));
  const now = Date.now(); if(now - checked < 60000) return; checked = now;   // la revisión completa, a lo más una vez por minuto
  const c = await caches.open(SHELL), keys = await c.keys();
  await Promise.allSettled(keys.filter(r => new URL(r.url).origin === location.origin).map(r => fetch(r.url).then(res => { if(res.ok) return c.put(r, res); })));
}

// Pide la versión del servidor, la guarda y avisa si cambió respecto de la guardada
async function refresh(req, cacheName, key, old){
  const r = await fetch(req.url);
  if(r.ok){
    const c = await caches.open(cacheName);
    if(old && await differs(old.clone(), r.clone())) newVersion();
    await c.put(key, r.clone());
  }
  return r;
}

// Páginas: primero internet con 3 s de espera máxima; si no, lo guardado (y la de internet se guarda igual cuando llegue)
function navigate(e, key){
  const res = (async () => {
    const old = await caches.match(key);
    const net = refresh(e.request, SHELL, key, old ? old.clone() : null);
    e.waitUntil(net.catch(() => {}));
    if(!old) return net;
    const timeout = new Promise(ok => setTimeout(() => ok(old), NAV_TIMEOUT));
    return Promise.race([net.then(r => r.ok ? r : old).catch(() => old), timeout]);
  })();
  e.respondWith(res);
}

// Archivos propios: lo guardado al tiro; por detrás, la versión del servidor
function staleWhileRevalidate(e){
  e.respondWith((async () => {
    const hit = await caches.match(e.request);
    const net = refresh(e.request, SHELL, e.request, hit ? hit.clone() : null);
    if(hit){ e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
}

// Primero internet (y se guarda la respuesta); sin conexión, lo guardado.
const networkFirst = (req, cacheName, key = req) => fetch(req.url, {cache:'no-cache'}).then(r => {
  if(r.ok){ const c = r.clone(); caches.open(cacheName).then(ca => ca.put(key, c)); }
  return r;
}).catch(() => caches.match(key));

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);

  // Cada guía guarda su propia página: la en español (index.html) y la en chino (zh/index.html)
  if(req.mode === 'navigate'){ navigate(e, url.pathname.includes('/zh/') ? './zh/index.html' : './index.html'); return; }
  if(url.origin === location.origin){ staleWhileRevalidate(e); return; }
  if(FRESH.test(url.host)){ e.respondWith(networkFirst(req, RT)); return; }

  // Todo lo demás (mapas, fotos, Wikipedia, rutas, fuentes): primero lo guardado
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if(r && (r.ok || r.type === 'opaque')){ const c = r.clone(); caches.open(RT).then(ca => ca.put(req, c)); }
    return r;
  })));
});
