// Durante el viaje: marcar actividades como hechas o saltadas, escribir notas, y ver qué toca «Ahora» y «Siguiente».
// Todo queda en este navegador (localStorage), por persona y por dispositivo; se puede exportar e importar como .json.
// Para probar otra fecha y hora: ?hoy=2027-01-20&hora=10:30 en la URL.
import { readJSON, writeJSON } from '../lib/storage.js';
import { allTried, mergeTried } from './tried.js';

const KEY = 'eurotrip2027-notas';
let S = readJSON(KEY, {});            // {clave de actividad: {done, skip, note}}
// Ruta paralela de Cui: sus marcas van aparte (claves «cui:…»), para no mezclarse con lo hecho por el grupo
const CKEY = 'eurotrip2027-cui';
let C = {}; try { C = JSON.parse(localStorage.getItem(CKEY) || '{}') || {}; } catch(e){ C = {}; }
const isCui = k => k.startsWith('cui:');
const st = k => (isCui(k) ? C : S)[k] || {};
const save = k => { if(k && isCui(k)){ try { localStorage.setItem(CKEY, JSON.stringify(C)); } catch(e){} } else writeJSON(KEY, S); };

// Bloque «Ruta paralela de Cui» abierto o cerrado (cerrado por defecto)
const OKEY = 'eurotrip2027-cui-open';
export function cuiOpen(){ try { return localStorage.getItem(OKEY) === '1'; } catch(e){ return false; } }
export function setCuiOpen(v){ try { localStorage.setItem(OKEY, v ? '1' : '0'); } catch(e){} }

export const TZ = {ES:'Europe/Madrid', FR:'Europe/Paris', CH:'Europe/Zurich', IT:'Europe/Rome', GR:'Europe/Athens', PT:'Europe/Lisbon'};
export const itemKey = (isoDay, it) => `${isoDay} ${it.h || ''} ${it.n}`;

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const toMin = h => { const m = /(\d{1,2}):(\d{2})/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; };

// Clases de una actividad según lo marcado
export const stateClass = k => { const s = st(k); return (s.done ? ' hecho' : '') + (s.skip ? ' saltada' : ''); };

// Plan elegido en los días con dos versiones (A por defecto), guardado aparte de lo marcado
const PKEY = 'eurotrip2027-plan';
export function getPlan(day){ try { return (JSON.parse(localStorage.getItem(PKEY) || '{}')[day]) || 'A'; } catch(e){ return 'A'; } }
export function setPlan(day, k){ try { const o = JSON.parse(localStorage.getItem(PKEY) || '{}'); o[day] = k; localStorage.setItem(PKEY, JSON.stringify(o)); } catch(e){} }

// Casilla «✓ Hecho», «Saltar» y «📝 Nota» de una actividad
export function controlsHTML(k){
  const s = st(k);
  return `<span class="actl"><span class="nowtag" aria-live="polite"></span>
    <label class="hecho-chk"><input type="checkbox" data-pg="done"${s.done ? ' checked' : ''}> ✓ Hecho</label>
    <button type="button" data-pg="skip" aria-pressed="${!!s.skip}">${s.skip ? 'Saltada · deshacer' : 'Saltar'}</button>
    <button type="button" data-pg="note" aria-expanded="${!!s.note}">📝 Nota${s.note ? ' ✓' : ''}</button></span>
    <span class="anote"${s.note ? "" : " hidden"}><textarea rows="2" maxlength="600" aria-label="Nota de esta actividad" placeholder="Qué nos gustó, dónde comimos, un dato útil…">${esc(s.note || '')}</textarea>
    <a class="eat" href="#/gastos">💶 Anotar el gasto en Gastos →</a></span>`;
}

// Resumen del día: «X de Y actividades hechas» y las notas
function summary(rec){
  const lis = [...rec.querySelectorAll('li[data-k]')];
  const done = lis.filter(li => st(li.dataset.k).done).length;
  const skip = lis.filter(li => st(li.dataset.k).skip).length;
  const notes = lis.map(li => [li, st(li.dataset.k).note]).filter(([, n]) => n);
  const el = rec.querySelector('.dsum'); if(!el) return;
  el.innerHTML = `<b>${done} de ${lis.length} actividades hechas</b>${skip ? ` · ${skip} saltada${skip > 1 ? 's' : ''}` : ''}`
    + (notes.length ? `<ul>${notes.map(([li, n]) => `<li><b>${esc(li.dataset.h || '')} ${esc(li.dataset.n)}:</b> ${esc(n)}</li>`).join('')}</ul>` : '');
}

// Fecha y minuto actuales en la zona horaria de la ciudad
function nowIn(tz){
  const q = new URLSearchParams(location.search);
  if(q.get('hoy')) return {date:q.get('hoy'), min:toMin(q.get('hora') || '12:00')};
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'})
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return {date:`${p.year}-${p.month}-${p.day}`, min:+p.hour * 60 + +p.minute};
  } catch(e){ const d = new Date(); return {date:d.toISOString().slice(0, 10), min:d.getHours() * 60 + d.getMinutes()}; }
}

// Pasadas, «Ahora» y «Siguiente» en cada recorrido de la página
export function tick(root = document){
  root.querySelectorAll('.rec[data-day]').forEach(rec => {
    const now = nowIn(rec.dataset.tz), lis = [...rec.querySelectorAll('li[data-k]')];
    let cur = -2;   // -2: día futuro, -1: hoy antes de la primera actividad, n: actividad en curso, Infinity: día pasado
    if(rec.dataset.day < now.date) cur = Infinity;
    else if(rec.dataset.day === now.date){
      cur = -1;
      lis.forEach((li, j) => { const t = toMin(li.dataset.h); if(t != null && t <= now.min) cur = j; });
    }
    lis.forEach((li, j) => {
      const past = j < cur, isNow = j === cur, isNext = j === cur + 1 && cur > -2 && cur !== Infinity;
      li.classList.toggle('pasada', past); li.classList.toggle('ahora', isNow); li.classList.toggle('sig', isNext);
      const tag = li.querySelector('.nowtag'); if(tag) tag.textContent = isNow ? 'Ahora' : isNext ? 'Siguiente' : '';
    });
    rec.classList.toggle('hoy', rec.dataset.day === now.date);
  });
}

export function refresh(root = document){ root.querySelectorAll('.rec[data-day]').forEach(summary); tick(root); }

function update(li, patch){
  const k = li.dataset.k, s = {...st(k), ...patch}, T = isCui(k) ? C : S;
  Object.keys(s).forEach(x => { if(!s[x]) delete s[x]; });
  if(Object.keys(s).length) T[k] = s; else delete T[k];
  save(k);
  li.classList.toggle('hecho', !!s.done); li.classList.toggle('saltada', !!s.skip);
  const sk = li.querySelector('[data-pg="skip"]'); if(sk){ sk.setAttribute('aria-pressed', !!s.skip); sk.textContent = s.skip ? 'Saltada · deshacer' : 'Saltar'; }
  const nb = li.querySelector('[data-pg="note"]'); if(nb) nb.textContent = '📝 Nota' + (s.note ? ' ✓' : '');
  summary(li.closest('.rec'));
}

export function initProgress(){
  document.addEventListener('change', e => {
    const c = e.target.closest('[data-pg="done"]'); if(!c) return;
    const li = c.closest('li[data-k]'); update(li, {done:c.checked, skip:c.checked ? false : st(li.dataset.k).skip});
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pg]'); if(!b || b.dataset.pg === 'done') return;
    const li = b.closest('li[data-k]');
    if(b.dataset.pg === 'skip'){ const skip = !st(li.dataset.k).skip; update(li, {skip, done:skip ? false : st(li.dataset.k).done}); const c = li.querySelector('[data-pg="done"]'); if(c && skip) c.checked = false; }
    if(b.dataset.pg === 'note'){ const box = li.querySelector('.anote'), open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', open); if(open) box.querySelector('textarea').focus(); }
  });
  let t = null;
  document.addEventListener('input', e => {
    const ta = e.target.closest('.anote textarea'); if(!ta) return;
    clearTimeout(t); t = setTimeout(() => update(ta.closest('li[data-k]'), {note:ta.value.trim()}), 400);
  });
  setInterval(() => tick(), 60000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden) tick(); });
}

// Exportar e importar las notas (hoja «Más»)
export function exportNotes(){
  const data = JSON.stringify({app:'Europa en familia 2027', version:1, exportado:new Date().toISOString(), notas:S, probados:allTried()}, null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
  a.download = `notas-viaje-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importNotes(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if(!f) return;
    try {
      const j = JSON.parse(await f.text()), notes = j.notas || j;
      if(typeof notes !== 'object' || Array.isArray(notes)) throw new Error('formato');
      let n = 0;
      for(const [k, v] of Object.entries(notes)){
        if(!v || typeof v !== 'object') continue;
        const cur = S[k] || {}, note = [cur.note, v.note].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ');
        S[k] = {...cur, ...(v.done ? {done:true} : {}), ...(v.skip ? {skip:true} : {}), ...(note ? {note} : {})}; n++;
      }
      const t = mergeTried(j.probados);
      save(); refreshAll(); document.dispatchEvent(new Event('probados'));
      alert(`Listo: se importaron ${n} actividades con marcas o notas${t ? ` y ${t} ${t === 1 ? 'plato probado' : 'platos probados'}` : ''}.`);
    } catch(e){ alert('No se pudo leer el archivo. Elijan un .json exportado desde esta guía.'); }
  });
  inp.click();
}

// Vuelve a dibujar las casillas y notas con lo guardado (después de importar)
function refreshAll(){
  document.querySelectorAll('li[data-k]').forEach(li => {
    const s = st(li.dataset.k);
    li.classList.toggle('hecho', !!s.done); li.classList.toggle('saltada', !!s.skip);
    const c = li.querySelector('[data-pg="done"]'); if(c) c.checked = !!s.done;
    const ta = li.querySelector('.anote textarea'); if(ta) ta.value = s.note || '';
    const nb = li.querySelector('[data-pg="note"]'); if(nb) nb.textContent = '📝 Nota' + (s.note ? ' ✓' : '');
    const sk = li.querySelector('[data-pg="skip"]'); if(sk) sk.textContent = s.skip ? 'Saltada · deshacer' : 'Saltar';
  });
  refresh();
}
