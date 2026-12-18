// Almuerzos y cenas por día: la lista de js/data/meals.js agrupada por día y comida, en bloques desplegables.
// Arriba, un filtro por columna. Dentro de cada bloque van primero los que tienen menú del día.
import { MEALS, MEAL_NOTES, TRAIN_LUNCH } from '../../js/data/meals.js';
import { DAYS } from '../../js/data/days.js';
import { $ } from '../../js/lib/dom.js';
import { NOW, FIRST, LAST, iso, dayDate } from '../../js/lib/dates.js';

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const MONTH = {ene:0, feb:1};
const WD = {Lun:'Lunes', Mar:'Martes', Mié:'Miércoles', Jue:'Jueves', Vie:'Viernes', Sáb:'Sábado', Dom:'Domingo'};
const MEAL_ORDER = {Almuerzo:0, Cena:1};

// «Sáb 9 ene Almuerzo (alt.)» → {slot:'2027-01-09 Almuerzo', alt:true}
const when = s => s.split('; ').map(w => {
  const [, n, m, meal] = w.split(' ');
  return {slot:`${iso(new Date(2027, MONTH[m], +n))} ${meal}`, alt:w.includes('(alt.)')};
});
const menuKind = s => /^No\b/.test(s) ? 'no' : /^Consultar/.test(s) ? 'ask' : 'yes';
const riceKind = s => s.includes('★') ? 'star' : /^Sí/.test(s) ? 'yes' : /^No\b/.test(s) ? 'no' : 'maybe';
const priceMax = s => Math.max(...(s.match(/\d+/g) || [0]).map(Number));

const R = MEALS.map(([city, name, addr, order, price, menu, rice, w]) => ({
  city, name:name.replace(/\s*★ PARA CUI/, ''), cui:/PARA CUI/.test(name), addr, order, price, menu, rice,
  when:when(w), mk:menuKind(menu), rk:riceKind(rice), max:priceMax(price), text:norm([city, name, addr, order].join(' '))
}));
// Todas las comidas del viaje: las que tienen restaurantes y las que tienen solo una nota del itinerario
const SLOTS = [...new Set([...R.flatMap(r => r.when.map(w => w.slot)), ...Object.keys(MEAL_NOTES)])]
  .sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || MEAL_ORDER[a.slice(11)] - MEAL_ORDER[b.slice(11)]);
const DAY_OF = Object.fromEntries(DAYS.map(d => [iso(dayDate(d)), d]));
const onTrain = s => s.endsWith('Almuerzo') && TRAIN_LUNCH.includes(s.slice(0, 10));
const slotTitle = s => { const d = DAY_OF[s.slice(0, 10)]; return `${WD[d.wd] || d.wd} ${d.n} ${d.m} · ${onTrain(s) ? 'Almuerzo liviano en el tren 🚆' : s.slice(11)}`; };
const CITIES = [...new Set(R.map(r => r.city))];

const F = {city:'', meal:'', price:'', menu:'', rice:'', q:''};
let open = new Set();   // comidas desplegadas
const PRICE = {15:r => r.max <= 15, 25:r => r.max <= 25, 30:r => r.max > 25};
const RICE = {any:r => r.rk === 'yes' || r.rk === 'star', star:r => r.rk === 'star'};
const MENU_FIRST = {yes:0, ask:1, no:2};
const filtering = () => Object.entries(F).some(([k, v]) => v && k !== 'meal');   // «Comida» solo elige qué filas se ven
const ok = r => (!F.city || r.city === F.city) && (!F.price || PRICE[F.price](r)) && (!F.menu || r.mk === F.menu)
  && (!F.rice || RICE[F.rice](r)) && (!F.q || r.text.includes(norm(F.q)));

const TAG = {
  menu:{yes:['ok', 'Menú del día: Sí'], ask:['ask', 'Menú del día: consultar'], no:['no', 'Menú del día: No']},
  rice:{star:['star', 'Arroz: ★ especialidad'], yes:['ok', 'Arroz: Sí'], maybe:['ask', 'Arroz: a veces'], no:['no', 'Arroz: No']}
};
const tag = (type, k) => `<span class="mb ${TAG[type][k][0]}">${TAG[type][k][1]}</span>`;
// El detalle entre paréntesis o tras la coma («Sí, L–V (verificar)» → «L–V (verificar)»)
const extra = s => s.replace(/^(Sí|No|Consultar)(?=[\s,(]|$)[,]?\s*/, '').replace(/^★\s*/, '').replace(/^\((.*)\)$/, '$1').replace(/^★\s*/, '');
const mapsURL = r => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${r.name}, ${r.addr}`);

const placeHTML = (r, alt) => {
  const det = [r.mk !== 'no' && !/^men[uú] del d[ií]a$/i.test(extra(r.menu)) && extra(r.menu) ? `Menú: ${extra(r.menu)}` : '', r.rk !== 'no' && extra(r.rice) ? `Arroz: ${extra(r.rice)}` : ''].filter(Boolean).join(' · ');
  return `<li class="mr"><div class="mrh"><b>${esc(r.name)}</b>${r.cui ? '<span class="mb cui">Para Cui</span>' : ''}${alt ? '<span class="mb no">Alternativa</span>' : ''}<span class="mprice">${esc(r.price)}</span></div>
    <div class="mtags">${tag('menu', r.mk)}${tag('rice', r.rk)}</div>
    <p>Pidan: ${esc(r.order)}</p>${det ? `<small>${esc(det)}</small>` : ''}
    <a href="${mapsURL(r)}" target="_blank" rel="noopener">📍 ${esc(r.addr)} ↗</a></li>`;
};

function render(){
  const meal = s => !F.meal || s.endsWith(F.meal);
  let shown = 0;
  const html = SLOTS.filter(meal).map(s => {
    const list = R.filter(r => ok(r) && r.when.some(w => w.slot === s))
      .sort((a, b) => MENU_FIRST[a.mk] - MENU_FIRST[b.mk] || a.max - b.max);
    const note = MEAL_NOTES[s], any = R.some(r => r.when.some(w => w.slot === s));
    // Sin restaurantes que mostrar: se oculta, salvo las comidas sin opciones (tren, vuelo) cuando no hay filtros
    if(!list.length && (any || (filtering()))) return '';
    shown += list.length;
    const cities = [...new Set(list.map(r => r.city))].join(' y ');
    const nMenu = list.filter(r => r.mk === 'yes').length, nRice = list.filter(r => RICE.any(r)).length;
    const isOpen = open.has(s) || (filtering() && list.length);
    if(!list.length) return `<div class="mgrp none${onTrain(s) ? ' train' : ''}" data-slot="${s}"><div class="msum"><span class="mtit">${slotTitle(s)}</span><small>${esc(note)}</small></div></div>`;
    return `<details class="mgrp${onTrain(s) ? ' train' : ''}" data-slot="${s}" ${isOpen ? 'open' : ''}><summary class="msum"><span class="mtit">${slotTitle(s)}</span>
      <span class="minfo">${onTrain(s) ? 'Para comprar antes de subir: ' : ''}${esc(cities)} · ${list.length} ${list.length === 1 ? 'opción' : 'opciones'}${nMenu ? ` · <b>${nMenu} con menú del día</b>` : ''}${nRice ? ` · ${nRice} con arroz` : ''}</span></summary>
      ${note ? `<p class="mnote"><b>Según el itinerario:</b> ${esc(note)}</p>` : ''}<ul>${list.map(r => placeHTML(r, r.when.find(w => w.slot === s).alt)).join('')}</ul></details>`;
  }).join('');
  $('mList').innerHTML = html || '<p class="mnone">Ningún restaurante cumple todos los filtros. Prueben quitando alguno.</p>';
  $('mCount').innerHTML = filtering() ? `<b>${shown}</b> opciones con estos filtros <button type="button" class="mclear" data-clear>Quitar filtros</button>`
    : '<button type="button" class="mclear" data-all="1">Abrir todo</button><button type="button" class="mclear" data-all="0">Cerrar todo</button>';
}

const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
function renderFilters(){
  $('mFilters').innerHTML = `
    <label>Ciudad<select data-k="city">${opt('', 'Todas', F.city)}${CITIES.map(c => opt(c, c, F.city)).join('')}</select></label>
    <label>Comida<select data-k="meal">${opt('', 'Almuerzo y cena', F.meal)}${opt('Almuerzo', 'Almuerzo', F.meal)}${opt('Cena', 'Cena', F.meal)}</select></label>
    <label>Precio p/p<select data-k="price">${opt('', 'Todos', F.price)}${opt('15', 'Hasta 15', F.price)}${opt('25', 'Hasta 25', F.price)}${opt('30', 'Más de 25', F.price)}</select></label>
    <label>Menú del día<select data-k="menu">${opt('', 'Todos', F.menu)}${opt('yes', 'Sí', F.menu)}${opt('ask', 'Consultar', F.menu)}${opt('no', 'No', F.menu)}</select></label>
    <label>Arroz<select data-k="rice">${opt('', 'Todos', F.rice)}${opt('any', 'Con arroz', F.rice)}${opt('star', '★ Especialidad', F.rice)}</select></label>
    <label class="mq">Buscar<input type="search" data-k="q" value="${esc(F.q)}" placeholder="Restaurante, plato o dirección"></label>`;
}
const clear = () => { Object.keys(F).forEach(k => { F[k] = ''; }); renderFilters(); };

const daySlots = key => SLOTS.filter(s => s.startsWith(key));
export const mealsLink = (key, text) => daySlots(key).length ? `<a class="eat" href="#comidas" data-meals="${key}">${text}</a>` : '';

// Desde el itinerario o «Hoy»: abre el almuerzo y la cena de ese día y baja hasta ellos
export function showMealsDay(key){
  clear(); open = new Set(daySlots(key)); render();
  setTimeout(() => document.querySelector(`#comidas [data-slot^="${key}"]`)?.scrollIntoView({block:'start'}), 80);
}

export function initComidas(){
  // Durante el viaje parte con las comidas de hoy abiertas
  if(NOW >= FIRST && NOW <= LAST) open = new Set(daySlots(iso(NOW)));
  renderFilters(); render();
  const box = $('comidas');
  box.addEventListener('change', e => { const k = e.target.dataset.k; if(k){ F[k] = e.target.value; render(); } });
  box.addEventListener('input', e => { if(e.target.dataset.k === 'q'){ F.q = e.target.value.trim(); render(); } });
  box.addEventListener('click', e => {
    if(e.target.closest('[data-clear]')){ clear(); render(); }
    const a = e.target.closest('[data-all]'); if(a){ open = a.dataset.all === '1' ? new Set(SLOTS) : new Set(); render(); }
  });
  // Recuerda lo que cada uno abre o cierra («toggle» no burbujea)
  box.addEventListener('toggle', e => { const s = e.target.dataset?.slot; if(s && !filtering()) open[e.target.open ? 'add' : 'delete'](s); }, true);
  document.addEventListener('click', e => { const a = e.target.closest('a[data-meals]'); if(a) showMealsDay(a.dataset.meals); });
}
