// Modo sin internet: registra el service worker (sw.js) y descarga de una vez mapas, recorridos, fotos e información.
// También avisa cuando hay una versión nueva del sitio y muestra en «Más» cuándo se guardó el viaje por última vez.
import { DSTOPS } from '../data/day-stops.js';
import { EAT } from '../data/restaurants.js';
import { METRO_MAPS } from '../data/transit.js';
import { $ } from '../lib/dom.js';
import { hav, WALK_KM, tilesFor, bboxOf } from '../lib/geo.js';
import { satelliteTileURLs } from '../lib/leaflet-map.js';
import { osrmURL } from '../services/routing.js';
import { wikiQ, wikiURL } from '../services/wikipedia.js';
import { loadAllPages, LAZY_FILES } from '../core/lazy.js';

// Peso de las imágenes propias en WebP (medido en dic 2026): planos del metro y fotos de la guía en chino
const IMG_MB = {metro:1.1, zh:3.9};
const SAVED_KEY = 'eurotrip2027-offline-at';

// Conexión móvil o «ahorro de datos» (si el navegador lo informa)
const onMobileData = () => { const c = navigator.connection; return !!c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '') || c.type === 'cellular'); };

// Guía en chino: su página, sus datos y sus fotos (zh/img), para que también funcione sin internet
async function zhURLs(){
  const ids = ['es', 'fr', 'ch', 'it', 'gr', 'pt'];
  const mods = await Promise.all(ids.map(id => import(`../../zh/data/${id}.js`)));
  const imgs = mods.flatMap(m => Object.values(m)).filter(c => c && c.places).flatMap(c => [...c.places, ...c.food].map(x => x.img));
  return ['index.html', 'zh.css', 'zh.js', 'speak.js', 'manifest.webmanifest', 'data/general.js', ...ids.map(id => `data/${id}.js`), ...imgs]
    .map(u => new URL('zh/' + u, location.href).href);
}

const canSW = 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
const fmtN = n => n.toLocaleString('es-CL');

function offlineURLs(){
  const tiles = new Set(), routes = new Set(), wiki = new Set();
  const addArea = (pts, z0, z1) => {
    const b = bboxOf(pts), span = Math.max(b[2] - b[0], b[3] - b[1]);
    const zz1 = span > .5 ? Math.min(z1, 11) : span > .15 ? Math.min(z1, 13) : z1;
    tilesFor(b, Math.min(z0, zz1), zz1).forEach(([z, x, y]) => satelliteTileURLs(z, x, y).forEach(u => tiles.add(u)));
  };
  DSTOPS.flat().forEach(cl => {
    addArea(cl.s.map(p => [p[1], p[2]]), 13, 15);
    for(let i = 1; i < cl.s.length; i++) if(hav(cl.s[i - 1], cl.s[i]) <= WALK_KM) routes.add(osrmURL([cl.s[i - 1][1], cl.s[i - 1][2]], [cl.s[i][1], cl.s[i][2]]));
  });
  Object.values(EAT).forEach(list => addArea(list.map(r => [r[6], r[7]]), 13, 15));
  document.querySelectorAll('button.pl').forEach(b => wiki.add(wikiQ(b.dataset.q)));
  return {tiles:[...tiles], routes:[...routes], wiki:[...wiki]};
}

// Ejecuta fn sobre cada elemento con `conc` tareas en paralelo; los errores se ignoran
async function runPool(items, fn, conc, onStep){
  let i = 0, done = 0;
  await Promise.all(Array.from({length:conc}, async () => {
    while(i < items.length){ const it = items[i++]; try { await fn(it); } catch(e){} onStep(++done); }
  }));
}

async function download(U, n, btn){
  btn.disabled = true; await navigator.serviceWorker.ready;
  const bar = $('offBar'), txt = $('offTxt'); let total = n, got = 0;
  const step = () => { got++; if(got % 10 === 0 || got === total){ bar.style.width = (got / total * 100).toFixed(1) + '%'; txt.textContent = `Guardando… ${fmtN(got)} de ${fmtN(total)}`; } };
  const thumbs = new Set();
  await runPool(U.wiki, async q => { const r = await fetch(wikiURL(q)); const j = await r.clone().json(); const pg = Object.values((j.query || {}).pages || {})[0]; if(pg && pg.thumbnail) thumbs.add(pg.thumbnail.source); }, 4, step);
  document.querySelectorAll('.illus img').forEach(im => thumbs.add(im.src));
  total += thumbs.size;
  await runPool([...thumbs], u => fetch(u, {mode:'no-cors'}), 6, step);
  await runPool(METRO_MAPS, u => fetch(u), 4, step);
  await runPool(U.zh, u => fetch(u), 4, step);
  await runPool(U.routes, u => fetch(u), 3, step);
  await runPool(U.tiles, u => fetch(u, {mode:'no-cors'}), 8, step);
  bar.style.width = '100%';
  try { localStorage.setItem(SAVED_KEY, new Date().toISOString()); } catch(e){}
  paintSaved();
  txt.innerHTML = '✅ Listo. Este teléfono ya tiene el viaje guardado: funciona aunque no haya señal. Para que se vea como app, usen «Agregar a la pantalla de inicio» en el navegador.';
  try { if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e){}
}

async function renderBox(box){
  if(!canSW){
    box.innerHTML = `<b>Este modo funciona cuando la página está publicada en internet</b> (por ejemplo en Netlify o GitHub Pages), no al abrir el archivo directo desde el computador. Una vez publicada, abran el link en el teléfono y vuelvan a tocar este botón.`;
    return;
  }
  box.innerHTML = '<div class="netst">Calculando…</div>';
  await loadAllPages();   // las páginas que se cargan al abrirlas también tienen lugares con información
  let zh = []; try { zh = await zhURLs(); } catch(e){}
  const U = {...offlineURLs(), zh}, n = U.tiles.length + U.routes.length + U.wiki.length + METRO_MAPS.length + U.zh.length;
  const mb = Math.round(U.tiles.length * 0.012 + U.wiki.length * 0.12 + IMG_MB.metro + (zh.length ? IMG_MB.zh : 0) + 1);
  box.innerHTML = `<b>Guardar el viaje en este teléfono</b><br>Se guardan los mapas de cada día y de restaurantes (vista satélite), los planos del metro, los recorridos a pie, la información de cada lugar y sus fotos: unas ${fmtN(n)} descargas, cerca de ${mb} MB. Háganlo con Wi-Fi, una vez por teléfono, antes de viajar.
    ${onMobileData() ? '<div class="netst offwifi">📶 Recomendado descargar con wifi (en el hotel)</div>' : ''}
    <div class="bar"><i id="offBar"></i></div><div id="offTxt" class="netst">Listo para empezar: ~${mb} MB.</div><button type="button" id="offGo">Descargar ahora (~${mb} MB)</button>`;
  $('offGo').addEventListener('click', ev => download(U, n, ev.currentTarget));
}

// Muestra u oculta el cuadro de descarga (botón de la portada)
export function toggleOfflineBox(){
  const box = $('offBox');
  box.hidden = !box.hidden;
  if(!box.hidden) renderBox(box);
}

// Abre el cuadro de descarga y lo muestra en pantalla (desde el menú o el pie). Se llama después de ir a la portada.
export function revealOfflineBox(){
  const box = $('offBox');
  if(box.hidden) toggleOfflineBox();
  setTimeout(() => box.scrollIntoView({block:'center'}), 80);
}

// «Guardado para usar sin internet: 30 dic, 19:40» en la hoja «Más»
function paintSaved(){
  const el = $('savedAt'); if(!el) return;
  let at = null; try { at = localStorage.getItem(SAVED_KEY); } catch(e){}
  if(!at){ el.hidden = true; return; }
  const d = new Date(at);
  el.textContent = `Guardado para usar sin internet: ${d.toLocaleDateString('es-CL', {day:'numeric', month:'short'}).replace('.', '')}, ${d.toLocaleTimeString('es-CL', {hour:'2-digit', minute:'2-digit', hour12:false})}`;
  el.hidden = false;
}

// Aviso discreto cuando el service worker trae una versión nueva: no recarga solo, para no perder lo que se está viendo
export function showUpdate(text = 'Hay una versión nueva del itinerario', btn = 'Recargar'){
  if(document.getElementById('updBar')) return;
  const bar = document.createElement('div');
  bar.id = 'updBar'; bar.className = 'updbar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>${text}</span> · <button type="button">${btn}</button><button type="button" class="x" aria-label="Cerrar">✕</button>`;
  bar.querySelector('button').addEventListener('click', () => location.reload());
  bar.querySelector('.x').addEventListener('click', () => bar.remove());
  document.body.append(bar);
}

export function initOffline(){
  paintSaved();
  const netSt = $('netSt');
  const paint = () => { netSt.textContent = navigator.onLine ? '' : '● Sin conexión: mostrando lo guardado en este teléfono'; };
  addEventListener('online', paint); addEventListener('offline', paint); paint();
  if(!canSW) return;
  const firstVisit = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('message', e => { if(e.data && e.data.type === 'update') showUpdate(); });
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(reg => {
      // En la primera visita los archivos se cargaron antes de que existiera el service worker: se le pide guardarlos
      // (más los archivos de las páginas que se cargan al abrirlas; en las visitas siguientes solo se guarda lo que falte)
      if(!reg.active) return;
      const lazy = LAZY_FILES.map(f => new URL(f, location.href).href);
      if(!firstVisit){ reg.active.postMessage({type:'precache', urls:lazy}); return; }
      const urls = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin));
      reg.active.postMessage({type:'precache', urls:[...urls, ...lazy]});
    })
    .catch(() => {});
}
