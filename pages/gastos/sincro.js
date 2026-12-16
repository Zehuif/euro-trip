// Sincronización con Google Sheets y Drive, a través de google-sheets/Code.gs publicado como aplicación web.
// Sin señal no se pierde nada: los cambios esperan en S.queue y las fotos en S.photoQueue.
import { S, save, pname } from './guardado.js';
import { debtShares, toEUR } from './cuentas.js';
import { getPhoto, putPhoto } from './fotos.js';

export const connected = () => !!S.sheet;
export const pendingCount = () => S.queue.length + S.photoQueue.length;
export let busy = false;

let paint = () => {}, timer = null, again = false;
export const onSync = fn => { paint = fn; };   // fn(llegaronCambios)
export const queueSync = () => { if(!connected()) return; clearTimeout(timer); timer = setTimeout(sync, 1200); };

async function call(body, sheet = S.sheet){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
  let res, text;
  try {
    // text/plain evita la consulta previa (CORS) que Apps Script no responde
    res = await fetch(sheet.url, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({...body, key:sheet.key}), signal:ctl.signal});
    text = await res.text();
  } catch(e){ 
    // Si la aplicación web pide iniciar sesión, el navegador solo informa una falla de red: no se puede distinguir de una mala señal
    throw new Error(e.name === 'AbortError' || !navigator.onLine ? 'Google no respondió a tiempo. Revisen la señal'
      : 'Google no aceptó la conexión. Si hay señal, en Apps Script el acceso debe ser «Cualquier persona» (Implementar → Administrar implementaciones → ✏️)');
 ; }
  finally { clearTimeout(t); }
  let j; try { j = JSON.parse(text); } catch(e){ throw new Error('la aplicación web no está abierta para «Cualquier persona», o la dirección no es la correcta'); }
  if(!j.ok) throw new Error(j.error || 'respuesta inválida');
  return j;
}

// Además del gasto va su reparto ya calculado, para que la planilla muestre lo mismo que la app
const outgoing = it => it.del || it.kind === 'pay' ? it : {...it, calc:{sh:debtShares(it), eur:toEUR(it)}};

function merge(j){
  let news = 0;
  (j.items || []).forEach(({calc, ...it}) => {
    if((S.items[it.id]?.at || 0) >= it.at) return;
    S.items[it.id] = it; news++;
    S.queue = S.queue.filter(id => id !== it.id);   // la versión local era más antigua
  });
  if(j.cfg && j.cfg.at > S.cfg.at){ S.cfg = j.cfg; news++; }
  return news;
}

async function pushPhotos(){
  for(const key of [...S.photoQueue]){
    const it = Object.values(S.items).find(i => i.photos?.includes(key)), data = it && await getPhoto(key);
    if(data) await call({action:'photo', photo:key, name:`${it.date} ${it.place} (${pname(it.by)})`, data:data.split(',')[1]});
    S.photoQueue = S.photoQueue.filter(k => k !== key); save(); paint(false);
  }
}

export async function sync(){
  if(!connected() || !navigator.onLine) return paint(false);
  if(busy){ again = true; return; }
  busy = true; paint(false);
  let news = 0;
  try {
    const sent = S.queue.map(id => S.items[id]).filter(Boolean).map(outgoing), was = S.sheet;
    const j = await call({action:'sync', since:S.seq, cfg:S.cfg, items:sent});
    if(S.sheet === was){
      // Sale de la cola solo lo que no cambió mientras se enviaba
      S.queue = S.queue.filter(id => !sent.some(x => x.id === id && x.at === S.items[id]?.at));
      news = merge(j); S.seq = j.seq; S.last = Date.now(); S.err = ''; save();
      await pushPhotos();
    }
  } catch(e){ S.err = e.message; save(); }
  busy = false; paint(!!news);
  if(again){ again = false; queueSync(); }
}

// Código del enlace de conexión: dirección y clave. No va en el repositorio, que es público: solo en los enlaces que ustedes envían.
export const encodeLink = s => btoa(JSON.stringify([s.url, s.key])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decodeLink(code){
  const [url, key] = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/')));
  return {url, key};
}
export async function connect(text, key){
  let s = {url:text.trim(), key:(key || '').trim()};
  const code = /[?&]c=([\w-]+)/.exec(text);
  if(code) try { s = decodeLink(code[1]); } catch(e){ throw new Error('El enlace de conexión está incompleto. Pidan que se los envíen de nuevo.'); }
  if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(s.url)) throw new Error('La dirección debe empezar con https://script.google.com y terminar en /exec.');
  if(!s.key) throw new Error('Falta la clave.');
  await call({action:'ping'}, s).catch(e => { throw new Error('No se pudo conectar: ' + e.message + '.'); });
  // Todo lo anotado en este teléfono se sube; la planilla se queda con la versión más nueva de cada gasto
  if(S.sheet?.url !== s.url || S.sheet?.key !== s.key){
    S.seq = 0; S.queue = Object.keys(S.items);
    S.photoQueue = [...new Set([...S.photoQueue, ...Object.values(S.items).flatMap(i => i.photos || [])])];
  }
  S.sheet = s; S.err = ''; save();
  await sync();
}
export function disconnect(){ S.sheet = null; S.err = ''; save(); }

// Foto guardada en este teléfono o, si la subió otra persona, bajada desde Drive
export async function loadPhoto(key){
  const local = await getPhoto(key); if(local) return local;
  if(!connected()) return null;
  const j = await call({action:'photo-get', photo:key});
  const url = 'data:image/jpeg;base64,' + j.data;
  putPhoto(key, url).catch(() => {});
  return url;
}
