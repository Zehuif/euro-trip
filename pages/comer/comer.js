// Dónde comer: arriba la ciudad; a la izquierda el mapa y a la derecha, en bloques desplegables,
// los almuerzos y cenas de esa ciudad por día (js/data/meals.js) y al final los cafés, bocadillos
// y otros clásicos de la guía (js/data/restaurants.js) que no tienen un día asignado.
import { MEALS, MEAL_NOTES, TRAIN_LUNCH } from '../../js/data/meals.js';
import { MARKETS, TRAIN_MARKET, marketURL, marketBtn, RICE_VEG_TIP } from '../../js/data/markets.js';
import { MEAL_COORDS } from '../../js/data/meal-coords.js';
import { EAT, DISHES, isTyp, FOOD_NAMES } from '../../js/data/restaurants.js';
import { DAYS } from '../../js/data/days.js';
import { $, cssCol, reduceMotion, whenVisible } from '../../js/lib/dom.js';
import { NOW, FIRST, LAST, iso, dayDate } from '../../js/lib/dates.js';
import { newMap, pin } from '../../js/lib/leaflet-map.js';
import { renderCityTabs, selectCityTab, cityColor } from '../../components/city-tabs/city-tabs.js';
import { isTried, setTried, countTried } from '../../js/features/tried.js';

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = t => norm(t).replace(/[^a-z0-9]/g, '');

// Pestañas en el orden del viaje. Ciudad de meals.js y del itinerario → pestaña.
const TABS = ['madrid', 'barcelona', 'paris', 'zurich', 'lucerna', 'chur', 'tirano', 'milan', 'venecia', 'florencia', 'pisa', 'roma', 'atenas', 'delfos', 'lisboa', 'toledo'];
export const KEY = {'Madrid':'madrid', 'Madrid: regreso a Chile':'madrid', 'Barcelona':'barcelona', 'París':'paris', 'Zúrich':'zurich', 'Zúrich y Lucerna':'zurich',
  'Lucerna':'lucerna', 'Chur':'chur', 'Tirano':'tirano', 'Milán':'milan', 'Venecia':'venecia', 'Florencia':'florencia', 'Pisa / Lucca':'pisa', 'Pisa y Lucca':'pisa',
  'Roma':'roma', 'Atenas':'atenas', 'Delfos':'delfos', 'Lisboa':'lisboa', 'Toledo':'toledo'};
const CAFE = /Pastelería|Heladería|Salón de té|Café|Postres|Panadería|Chocolatería|al paso|al trozo|Puesto|Souvlaki|Mercado|Barra/i;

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
// Etiquetas de la guía: «a» arroz, «a*» especialidad, «a?» a veces; «v» verduras de hoja, «v?» por verificar
const tagRice = t => /\ba\*/.test(t) ? 'star' : /\ba\?/.test(t) ? 'maybe' : /\ba\b/.test(t) ? 'yes' : 'no';
const tagVeg = t => /\bv\?/.test(t) ? 'maybe' : /\bv\b/.test(t) ? 'yes' : '';
const vegKind = s => /^Sí/.test(s || '') ? 'yes' : /verificar/.test(s || '') ? 'maybe' : '';
const priceMax = s => Math.max(...(s.match(/\d+/g) || [0]).map(Number));
const EURO_MAX = {'€':15, '€€':35, '€€€':50};

// Coordenadas: las de la guía si el lugar está en ella; si no, las de meal-coords.js
const sameName = (a, b) => { a = slug(a); b = slug(b); return a === b || a.startsWith(b) || b.startsWith(a); };
const guideOf = (key, name) => (EAT[key] || []).find(r => sameName(r[0], name));

// Todos los lugares, cada uno con su pestaña (key)
export const PLACES = MEALS.map(([city, name, addr, order, price, menu, rice, w, veg]) => {
  const key = KEY[city], nm = name.replace(/\s*★ PARA CUI/, ''), g = guideOf(key, nm);
  const ll = g ? [g[6], g[7]] : MEAL_COORDS[nm] || null;
  return {kind:'meal', key, name:nm, cui:/PARA CUI/.test(name), addr, order, price, menu, rice, when:when(w), type:g ? g[1] : '', desc:g ? g[3] : '',
    mk:menuKind(menu), rk:riceKind(rice), veg:vegKind(veg), max:priceMax(price), ll, text:norm([nm, addr, order, /^No\b/.test(rice) ? '' : rice].join(' '))};
});
for(const key of Object.keys(EAT)) for(const r of EAT[key]){
  if(PLACES.some(p => p.key === key && sameName(p.name, r[0]))) continue;
  PLACES.push({kind:CAFE.test(r[1]) || r[2] === '€' ? 'cafe' : 'other', key, name:r[0], type:r[1], price:r[2], desc:r[3], order:r[4],
    addr:`${r[5]}, ${FOOD_NAMES[key]}`, typ:isTyp(r), when:[], max:EURO_MAX[r[2]], ll:[r[6], r[7]], rk:tagRice(r[9] || ''), veg:tagVeg(r[9] || ''), text:norm([r[0], r[1], r[3], r[4], r[5]].join(' '))});
}
PLACES.forEach((p, i) => { p.id = i; });

// Comidas del viaje: las que tienen restaurantes y las que tienen solo una nota del itinerario (tren, vuelo)
const SLOTS = [...new Set([...PLACES.flatMap(p => p.when.map(w => w.slot)), ...Object.keys(MEAL_NOTES)])]
  .sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || MEAL_ORDER[a.slice(11)] - MEAL_ORDER[b.slice(11)]);
const DAY_OF = Object.fromEntries(DAYS.map(d => [iso(dayDate(d)), d]));
const inSlot = (p, s) => p.when.some(w => w.slot === s);
// Una comida aparece en las ciudades de sus restaurantes; sin restaurantes, en la ciudad del día
const SLOT_KEYS = Object.fromEntries(SLOTS.map(s => {
  const ks = [...new Set(PLACES.filter(p => inSlot(p, s)).map(p => p.key))];
  return [s, ks.length ? ks : [KEY[DAY_OF[s.slice(0, 10)]?.city]].filter(Boolean)];
}));
const onTrain = s => s.endsWith('Almuerzo') && TRAIN_LUNCH.includes(s.slice(0, 10));
const slotTitle = s => { const d = DAY_OF[s.slice(0, 10)]; return `${WD[d.wd] || d.wd} ${d.n} ${d.m} · ${onTrain(s) ? 'Almuerzo liviano en el tren 🚆' : s.slice(11)}`; };
const EXTRA = {cafe:'Cafés y bocadillos', other:'Otros clásicos de la guía'};
const EXTRA_INFO = {cafe:'Para una pausa o algo al paso, cualquier día', other:'Sin día asignado: por si quieren cambiar alguna comida'};

// Número de cada lugar en el mapa, por pestaña: primero los de las comidas, en orden, y después los demás
const NUM = {};
for(const k of TABS){
  const ids = [...SLOTS.flatMap(s => PLACES.filter(p => p.key === k && inSlot(p, s))), ...PLACES.filter(p => p.key === k && !p.when.length)].map(p => p.id);
  [...new Set(ids)].forEach((id, i) => { NUM[id] = i + 1; });
}
const tabPlaces = k => PLACES.filter(p => p.key === k);

/* ---------- Filtros ---------- */
const F = {meal:'', price:'', menu:'', rice:'', veg:'', q:''};
const state = {city:'madrid', dish:null, sel:null};
let open = new Set();   // bloques desplegados (comida o «cafe»/«other»)
const PRICE = {15:p => p.max <= 15, 25:p => p.max <= 25, 30:p => p.max > 25};
const RICE = {any:p => p.rk === 'yes' || p.rk === 'star', star:p => p.rk === 'star'};
const MENU_FIRST = {yes:0, ask:1, no:2};
const filtering = () => Object.entries(F).some(([k, v]) => v && k !== 'meal');   // «Comida» solo elige qué bloques se ven
const ok = p => (!F.price || PRICE[F.price](p)) && (!F.menu || p.mk === F.menu) && (!F.rice || (p.rk && RICE[F.rice](p))) && (!F.veg || !!p.veg) && (!F.q || p.text.includes(norm(F.q)));

/* ---------- Lista ---------- */
const TAG = {
  menu:{yes:['ok', 'Menú del día: Sí'], ask:['ask', 'Menú del día: consultar'], no:['no', 'Menú del día: No']},
  rice:{star:['star', 'Arroz: ★ especialidad'], yes:['ok', 'Arroz: Sí'], maybe:['ask', 'Arroz: a veces'], no:['no', 'Arroz: No']}
};
// Íconos junto al nombre: 🍚 arroz, 🍚★ especialidad, 🥬 verduras de hoja verde; «(verificar)» si no está confirmado
const ICON = {rice:{star:['🍚★', 'El arroz es la especialidad'], yes:['🍚', 'Tiene platos de arroz'], maybe:['🍚', 'Arroz a veces o por confirmar']},
  veg:{yes:['🥬', 'Tiene verduras de hoja verde'], maybe:['🥬', 'Verduras de hoja típicas de esa cocina, por confirmar']}};
export const foodIcons = p => ['rice', 'veg'].map(t => { const k = t === 'rice' ? p.rk : p.veg, x = ICON[t][k]; return x ? `<span class="fi${k === 'maybe' ? ' q' : ''}" title="${x[1]}">${x[0]}${k === 'maybe' ? '<small>(verificar)</small>' : ''}</span>` : ''; }).join('');
export const foodIconsText = p => [p.rk === 'star' ? '🍚★' : p.rk === 'yes' ? '🍚' : p.rk === 'maybe' ? '🍚?' : '', p.veg === 'yes' ? '🥬' : p.veg === 'maybe' ? '🥬?' : ''].filter(Boolean).join(' ');
export const hasRice = p => p.rk === 'yes' || p.rk === 'star';
const tag = (type, k) => `<span class="mb ${TAG[type][k][0]}">${TAG[type][k][1]}</span>`;
// El detalle entre paréntesis o tras la coma («Sí, L–V (verificar)» → «L–V (verificar)»)
const extra = s => s.replace(/^(Sí|No|Consultar)(?=[\s,(]|$)[,]?\s*/, '').replace(/^★\s*/, '').replace(/^\((.*)\)$/, '$1').replace(/^★\s*/, '');
export const mapsURL = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${p.name}, ${p.addr}`);

const placeHTML = (p, alt) => {
  const nb = `<span class="nb${p.ll ? '' : ' off'}" title="${p.ll ? 'Número en el mapa' : 'Sin ubicación en el mapa: usen la dirección'}">${NUM[p.id]}</span>`;
  const head = `<div class="mrh"><b>${esc(p.name)}</b>${foodIcons(p)}${p.cui ? '<span class="mb cui">Para Cui</span>' : ''}${alt ? '<span class="mb no">Alternativa</span>' : ''}<span class="mprice">${esc(p.price)}</span></div>`;
  const link = `<a href="${mapsURL(p)}" target="_blank" rel="noopener">📍 ${esc(p.addr)} ↗</a>`;
  if(p.kind !== 'meal') return `<li class="mr" data-p="${p.id}" tabindex="0">${nb}<div>${head}
    <div class="mtags">${p.typ ? '<span class="mb ok">Típico</span>' : ''}<span class="mb no">${esc(p.type)}</span></div>
    <p>${esc(p.desc)}</p><p>Pidan: ${esc(p.order)}</p>${link}</div></li>`;
  const det = [p.mk !== 'no' && !/^men[uú] del d[ií]a$/i.test(extra(p.menu)) && extra(p.menu) ? `Menú: ${extra(p.menu)}` : '', p.rk !== 'no' && extra(p.rice) ? `Arroz: ${extra(p.rice)}` : ''].filter(Boolean).join(' · ');
  return `<li class="mr" data-p="${p.id}" tabindex="0">${nb}<div>${head}
    <div class="mtags">${tag('menu', p.mk)}</div>
    <p>Pidan: ${esc(p.order)}</p>${det ? `<small>${esc(det)}</small>` : ''}${link}</div></li>`;
};

// Bloques de la ciudad elegida: [id del bloque, lugares que se ven]
function groups(k){
  const all = tabPlaces(k);
  const g = SLOTS.filter(s => SLOT_KEYS[s].includes(k) && (!F.meal || s.endsWith(F.meal)))
    .map(s => [s, all.filter(p => inSlot(p, s) && ok(p)).sort((a, b) => MENU_FIRST[a.mk] - MENU_FIRST[b.mk] || a.max - b.max)]);
  // Cafés y clásicos no tienen menú del día ni arroz: con esos filtros no aparecen
  if(!F.meal && !F.menu) for(const x of ['cafe', 'other']) g.push([x, all.filter(p => p.kind === x && ok(p))]);
  return g;
}

// Almuerzo en el tren: la tienda de la estación va primero
const trainMarket = id => { const t = onTrain(id) && TRAIN_MARKET[id.slice(0, 10)]; const m = t && MARKETS[t[0]].list.find(x => x.n === t[1]); return m ? [t[0], m] : null; };
const marketLi = ([city, m], first) => `<li class="mkt"><span class="nb">🛒</span><div><div class="mrh"><b>${esc(m.n)}</b>${first ? '<span class="mb ok">Primera opción</span>' : ''}${m.asia ? '<span class="mb no">Asiático</span>' : ''}</div>${m.note ? `<p>${esc(m.note)}</p>` : ''}<a href="${marketURL(m, city)}" target="_blank" rel="noopener">📍 ${marketBtn(m)} ↗</a></div></li>`;

// Supermercados de la ciudad elegida
function renderMarkets(k){
  const box = $('cMarkets'), mk = MARKETS[k];
  box.hidden = !mk; if(!mk) return;
  box.innerHTML = `<h3>Supermercados 🛒 · 超市 <small>${FOOD_NAMES[k]}</small></h3>
    <p class="sub">Para la comida de los trenes, fruta y verduras para el hotel, y arroz o comida asiática. ${RICE_VEG_TIP.replace(/^Arroz y verduras: c/, 'C')}</p>
    <ul>${mk.list.map(m => marketLi([k, m])).join('')}</ul>${mk.shop.es ? `<p class="shopl">🛍️ <b>Compras:</b> ${esc(mk.shop.es)}</p>` : ''}`;
}

function groupHTML(id, list, k){
  const slot = !EXTRA[id], note = slot ? MEAL_NOTES[id] : '', any = slot && PLACES.some(p => p.key === k && inSlot(p, id));
  // Sin nada que mostrar: se oculta, salvo las comidas sin opciones (tren, vuelo) cuando no hay filtros
  if(!list.length && (!slot || any || filtering())) return '';
  const train = slot && onTrain(id) ? ' train' : '';
  const tm = slot ? trainMarket(id) : null;
  if(!list.length) return `<div class="mgrp none${train}" data-slot="${id}"><div class="msum"><span class="mtit">${slotTitle(id)}</span><small>${esc(note)}</small></div>${tm ? `<ul>${marketLi(tm, true)}</ul>` : ''}</div>`;
  const nMenu = list.filter(p => p.mk === 'yes').length, nRice = list.filter(p => p.rk && RICE.any(p)).length;
  const others = slot ? SLOT_KEYS[id].filter(x => x !== k).map(x => FOOD_NAMES[x]) : [];
  const info = slot ? `${train ? 'Para comprar antes de subir · ' : ''}${list.length} ${list.length === 1 ? 'opción' : 'opciones'}${nMenu ? ` · <b>${nMenu} con menú del día</b>` : ''}${nRice ? ` · ${nRice} con arroz` : ''}${others.length ? ` · más opciones en ${esc(others.join(' y '))}` : ''}`
    : `${EXTRA_INFO[id]} · ${list.length} ${list.length === 1 ? 'lugar' : 'lugares'}`;
  const isOpen = open.has(id) || (filtering() && list.length);
  return `<details class="mgrp${train}${slot ? '' : ' extra'}" data-slot="${id}" ${isOpen ? 'open' : ''}><summary class="msum"><span class="mtit">${slot ? slotTitle(id) : EXTRA[id]}</span><span class="minfo">${info}</span></summary>
    ${note ? `<p class="mnote"><b>Según el itinerario:</b> ${esc(note)}</p>` : ''}<ul>${tm ? marketLi(tm, true) : ''}${list.map(p => placeHTML(p, slot && p.when.find(w => w.slot === id).alt)).join('')}</ul></details>`;
}

function renderList(){
  const k = state.city, g = groups(k);
  const html = g.map(([id, list]) => groupHTML(id, list, k)).join('');
  const shown = new Set(g.flatMap(([, l]) => l.map(p => p.id))).size;
  $('mList').innerHTML = html || '<p class="mnone">Ningún lugar de esta ciudad cumple todos los filtros. Prueben quitando alguno.</p>';
  $('mCount').innerHTML = filtering() ? `<span><b>${shown}</b> ${shown === 1 ? 'lugar' : 'lugares'} con estos filtros</span><button type="button" class="mclear" data-clear>Quitar filtros</button>`
    : '<button type="button" class="mclear" data-all="1">Abrir todo</button><button type="button" class="mclear" data-all="0">Cerrar todo</button>';
  if(state.sel != null) mark(state.sel);
}

// Filtros como botones: tocar uno lo activa y tocarlo de nuevo lo quita (dentro de un mismo grupo, uno a la vez)
const CHIPS = [['meal', 'Almuerzo', 'Almuerzo'], ['meal', 'Cena', 'Cena'], ['menu', 'yes', 'Menú del día'], ['rice', 'any', 'Con arroz 🍚'], ['veg', 'any', 'Con verduras 🥬'],
  ['price', '15', 'Hasta €15'], ['price', '25', 'Hasta €25']];
function renderFilters(){
  $('mFilters').innerHTML = `<label class="mq"><span class="sr">Buscar</span><input type="search" data-k="q" value="${esc(F.q)}" placeholder="🔍 Buscar restaurante o plato"></label>
    <div class="mchips">${CHIPS.map(([k, v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${F[k] === v}">${t}</button>`).join('')}</div>`;
}
const clear = () => { Object.keys(F).forEach(k => { F[k] = ''; }); state.dish = null; renderFilters(); };

// Platos típicos de la ciudad: tocar uno busca los lugares que lo sirven; la casilla lo marca como probado
const dishKey = (k, x) => `${k}:${x[0]}`;
const ALL_DISHES = Object.entries(DISHES).flatMap(([k, l]) => l.map(x => dishKey(k, x)));
const servedIn = (k, x) => tabPlaces(k).filter(p => p.text.includes(norm(x[1]))).length;
const DISH_NONE = {atenas:'Se encuentra en la mayoría de las tabernas.', lisboa:'Se encuentra en la mayoría de las tascas.'};
function renderTried(){ $('cTried').innerHTML = `Platos probados: <b>${countTried(ALL_DISHES)}</b> de ${ALL_DISHES.length}`; }
function renderDish(){
  renderTried();
  const k = state.city, dl = DISHES[k] || [], cd = $('cDish'), d = state.dish != null ? dl[state.dish] : null;
  cd.hidden = !dl.length;
  if(!dl.length) return;
  const n = countTried(dl.map(x => dishKey(k, x)));
  cd.innerHTML = `<summary><span>Qué probar en ${FOOD_NAMES[k]} <small class="dcount">· ${n} de ${dl.length} ${dl.length === 1 ? 'probado' : 'probados'}</small></span></summary><div class="chips2">${dl.map((x, j) => {
    const t = isTried(dishKey(k, x));
    return `<span class="dch${t ? ' done' : ''}"><input type="checkbox" class="dtry" data-try="${j}" ${t ? 'checked' : ''} aria-label="Probado: ${esc(x[0])}" title="Marcar como probado"><button type="button" data-d="${j}" aria-pressed="${j === state.dish}" title="${esc(x[2])}">${t ? '✓ ' : ''}${esc(x[0])}</button></span>`;
  }).join('')}</div>
    <p>${d ? `<b>${esc(d[0])}:</b> ${esc(d[2])} ${servedIn(k, d) ? 'En la lista quedan los lugares donde lo sirven.' : DISH_NONE[k] || 'Se encuentra en la mayoría de los restaurantes típicos.'}` : 'Toquen un plato para ver qué es y dónde comerlo. La casilla ☐ lo marca como probado.'}</p>`;
}

/* ---------- Mapa ---------- */
let mapReady = false, map = null, layer = null, markers = {};

function drawMap(){
  if(!window.L || !mapReady) return;
  if(!map){ map = newMap($('cMap')); if(!map) return; layer = L.layerGroup().addTo(map); }
  map.invalidateSize(); layer.clearLayers(); markers = {};
  const col = cssCol(cityColor(state.city)), vis = new Set(groups(state.city).flatMap(([, l]) => l.map(p => p.id)));
  for(const p of tabPlaces(state.city)) if(p.ll && vis.has(p.id))
    markers[p.id] = L.marker(p.ll, {icon:pin(String(NUM[p.id]), col), title:p.name}).bindTooltip(p.name).on('click', () => fromMap(p.id)).addTo(layer);
  const ids = openIds();
  stylePins(ids);
  fit(ids.length ? ids : Object.keys(markers).map(Number));
}
const openIds = () => [...document.querySelectorAll('#mList details[open] .mr')].map(li => +li.dataset.p);
// Con alguna comida abierta, sus lugares van llenos y los demás, solo con borde
function stylePins(ids = openIds()){
  const on = new Set(ids), col = cssCol(cityColor(state.city));
  for(const [id, m] of Object.entries(markers)) m.setIcon(pin(String(NUM[id]), col, on.size > 0 && !on.has(+id)));
}

// Encuadra el mapa en esos lugares (los que tienen ubicación)
function fit(ids){
  if(!map) return;
  const pts = [...new Set(ids)].map(id => markers[id]?.getLatLng()).filter(Boolean);
  if(pts.length === 1) map.setView(pts[0], 16, {animate:!reduceMotion});
  else if(pts.length) map.fitBounds(L.latLngBounds(pts).pad(.2), {maxZoom:16, animate:!reduceMotion});
}

function mark(id){
  document.querySelectorAll('#mList .mr').forEach(li => li.classList.toggle('on', +li.dataset.p === id));
  Object.entries(markers).forEach(([j, m]) => m.setZIndexOffset(+j === id ? 1000 : 0));
}
function selectPlace(id){
  state.sel = id; mark(id);
  const m = markers[id];
  if(map && m){ map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 16), {duration:reduceMotion ? 0 : .6}); m.openTooltip(); }
}
// Tocar un número del mapa abre su comida (si estaba cerrada) y baja hasta el lugar
function fromMap(id){
  state.sel = id;
  let li = document.querySelector(`#mList details[open] .mr[data-p="${id}"]`);
  if(!li){
    const g = document.querySelector(`#mList .mr[data-p="${id}"]`)?.closest('details');
    if(g){ g.open = true; open.add(g.dataset.slot); li = g.querySelector(`.mr[data-p="${id}"]`); }
  }
  mark(id); markers[id]?.openTooltip();
  li?.scrollIntoView({block:'nearest', behavior:reduceMotion ? 'auto' : 'smooth'});
}

/* ---------- Ciudad ---------- */
export function showCity(k){
  if(!TABS.includes(k)) return;
  if(k !== state.city){ state.city = k; state.sel = null; if(state.dish != null){ state.dish = null; F.q = ''; renderFilters(); } }
  $('cPanel').style.setProperty('--c', cssCol(cityColor(k)));
  $('cDish').style.setProperty('--c', cssCol(cityColor(k)));
  selectCityTab($('cTabs'), k, true);
  renderDish(); renderList(); renderMarkets(k); drawMap();
}
const refresh = () => { renderDish(); renderList(); drawMap(); };

const daySlots = key => SLOTS.filter(s => s.startsWith(key));
export const mealsLink = (key, text) => daySlots(key).length ? `<a class="eat" href="#comer" data-meals="${key}">${text}</a>` : '';

// Desde el itinerario o «Hoy»: elige la ciudad de ese día, abre su almuerzo y su cena y baja hasta ellos
export function showMealsDay(key){
  const slots = daySlots(key); if(!slots.length) return;
  clear(); open = new Set(slots); mapReady = true;
  const k = SLOT_KEYS[slots.find(s => !onTrain(s)) || slots[0]][0];
  state.city = null; showCity(k);
  // Espera a que la página se muestre para encuadrar el mapa y bajar hasta esa comida
  setTimeout(() => { drawMap(); document.querySelector(`#mList [data-slot^="${key}"]`)?.scrollIntoView({block:'start'}); }, 120);
}

export function initComer(){
  renderCityTabs($('cTabs'), TABS, showCity, k => tabPlaces(k).length);
  // Durante el viaje parte en la ciudad de hoy, con sus comidas abiertas
  if(NOW >= FIRST && NOW <= LAST){
    const today = daySlots(iso(NOW));
    if(today.length){ open = new Set(today); state.city = SLOT_KEYS[today[today.length - 1]][0] || state.city; }
  }
  renderFilters();

  const box = $('comer');
  box.addEventListener('input', e => { if(e.target.dataset.k === 'q'){ F.q = e.target.value.trim(); state.dish = null; renderDish(); renderList(); drawMap(); } });
  box.addEventListener('click', e => {
    if(e.target.closest('[data-clear]')){ clear(); refresh(); return; }
    const c = e.target.closest('.mchips button');
    if(c){ const {k, v} = c.dataset; F[k] = F[k] === v ? '' : v; renderFilters(); refresh(); return; }
    const a = e.target.closest('[data-all]');
    if(a){ open = a.dataset.all === '1' ? new Set([...SLOTS, ...Object.keys(EXTRA)]) : new Set(); renderList(); drawMap(); return; }
    const d = e.target.closest('#cDish button');
    if(d){
      const j = +d.dataset.d, x = DISHES[state.city][j]; state.dish = state.dish === j ? null : j;
      F.q = state.dish == null || !servedIn(state.city, x) ? '' : x[1]; renderFilters(); refresh(); return;
    }
    const li = e.target.closest('.mr'); if(li && !e.target.closest('a')) selectPlace(+li.dataset.p);
  });
  $('cDish').addEventListener('change', e => {
    const c = e.target.closest('.dtry'); if(!c) return;
    setTried(dishKey(state.city, DISHES[state.city][+c.dataset.try]), c.checked); renderDish();
    $('cDish').querySelector(`.dtry[data-try="${c.dataset.try}"]`)?.focus();
  });
  document.addEventListener('probados', renderDish);   // después de importar en «Más»
  $('mList').addEventListener('keydown', e => { const li = e.target.closest('.mr'); if(li && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); selectPlace(+li.dataset.p); } });
  // Recuerda lo que cada uno abre o cierra («toggle» no burbujea)
  $('mList').addEventListener('toggle', e => { const s = e.target.dataset?.slot; if(!s) return; if(!filtering()) open[e.target.open ? 'add' : 'delete'](s); if(map) stylePins(); }, true);
  // Al abrir una comida con la mano, el mapa se encuadra en sus lugares
  $('mList').addEventListener('click', e => {
    const g = e.target.closest('summary')?.parentElement; if(!g) return;
    setTimeout(() => { if(g.open) fit([...g.querySelectorAll('.mr')].map(li => +li.dataset.p)); }, 0);
  });

  // Enlaces «Dónde comer en <ciudad>» y «Almuerzo y cena» desde el itinerario y la portada
  document.addEventListener('click', e => {
    const m = e.target.closest('a[data-meals]'); if(m){ showMealsDay(m.dataset.meals); return; }
    const a = e.target.closest('a.eat[data-city]'); if(a){ mapReady = true; showCity(a.dataset.city); }
  });

  const k = state.city; state.city = null; showCity(k);
  whenVisible($('comer'), () => { mapReady = true; drawMap(); });
}
