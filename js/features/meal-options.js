// Opciones de restaurante para los almuerzos y cenas del «Recorrido del día», y el mapa de comida de cada día.
// Solo usa lugares que ya están en el sitio (js/data/meals.js y js/data/restaurants.js, vía pages/comer/comer.js), en este orden:
//   1) los nombrados en la actividad (por ejemplo «Taberna La Bola»),  2) los de esa comida en la página Comer,
//   3) si faltan, los de la guía de la ciudad más cercanos a la actividad. Precio ideal ~€20 por persona (máximo ~€30).
import { PLACES, KEY, mapsURL } from '../../pages/comer/comer.js';
import { FOODCITY } from '../data/restaurants.js';
import { iso, dayDate } from '../lib/dates.js';
import { hav, WALK_KM } from '../lib/geo.js';

const ONLY_FC = new Set(['toledo']);
const MIN_OPTS = 3, MAX_OPTS = 4, IDEAL = 20, MAX_PRICE = 30;
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const SYMBOL = {'€':'~€10–15', '€€':'~€20–30', '€€€':'~€35–50'};
const SYMBOL_MID = {'€':12, '€€':25, '€€€':42};
const SPECIAL = /fado|paella|despedida/i;   // cenas especiales: se permite pasar de ~€30

// Precio por persona: «€20–25» → 22,5 (los de la guía vienen como €, €€ o €€€)
const mid = p => { if(SYMBOL_MID[p.price]) return SYMBOL_MID[p.price]; const n = (p.price.match(/\d+/g) || []).map(Number); return n.length ? (Math.min(...n) + Math.max(...n)) / 2 : 25; };
const priceText = p => SYMBOL[p.price] || (/^~/.test(p.price) ? p.price : '~' + p.price.replace(/\s*\(.*\)$/, ''));
const typeText = p => p.type || p.order;
const whyText = p => p.desc && p.desc !== p.type ? p.desc.replace(/^(.{0,140}?[.!?])\s.*$/, '$1')
  : p.type && p.order && p.order !== p.type ? `Pidan: ${p.order}.`
  : /^Sí/.test(p.menu || '') ? (m => /men[uú]/i.test(m) ? `Tiene ${m}.` : `Tiene menú de mediodía${m ? `: ${m}` : ''}.`)(p.menu.replace(/^Sí,?\s*/, ''))
  : /★/.test(p.rice || '') ? 'Buen lugar para arroz o paella.' : 'Recomendado para esta comida en la página Comer.';

export const mealOf = it => it.meal || (/^Almuerzo/.test(it.n) ? 'Almuerzo' : /^Cena/.test(it.n) ? 'Cena' : '');

// Distancia de la actividad de referencia al restaurante, en tiempo
export function legMin(a, b){
  const km = hav(['', a[0], a[1]], ['', b[0], b[1]]);
  return km <= WALK_KM ? `🚶 ${Math.max(2, Math.round(km / 4.5 * 60))} min` : `🚇 ~${Math.round(km * 3 + 10)} min`;
}

// Ciudades de la guía que corresponden al día (la del día y las de sus mapas)
function cityKeys(d){
  const ks = new Set([KEY[d.city], FOODCITY[d.city]]);
  d.items.forEach(it => { if(it.cl){ ks.add(KEY[it.cl]); ks.add(FOODCITY[it.cl]); } });
  ks.delete(undefined); ks.delete(null);
  return ks;
}

function optionsFor(d, idx){
  const it = d.items[idx], meal = mealOf(it); if(!meal) return [];
  const slot = `${iso(dayDate(d))} ${meal}`, keys = cityKeys(d), text = norm(`${it.n} ${it.d || ''}`);
  // Punto de referencia: la actividad, o la anterior (o siguiente) con ubicación
  const prev = [...d.items.slice(0, idx + 1)].reverse().find(x => x.at) || d.items.slice(idx + 1).find(x => x.at);
  const ref = prev ? prev.at : null;
  const special = SPECIAL.test(`${it.n} ${it.d || ''}`);
  const dist = p => ref && p.ll ? hav(['', ref[0], ref[1]], ['', p.ll[0], p.ll[1]]) : 99;
  const score = p => Math.abs(mid(p) - IDEAL) / 10 + dist(p) / 2;
  const okPrice = p => special || mid(p) <= MAX_PRICE;
  const out = [];
  const add = p => { if(out.length < MAX_OPTS && !out.some(q => norm(q.name) === norm(p.name))) out.push(p); };
  // 1) Nombrados en la actividad
  PLACES.filter(p => keys.has(p.key) && norm(p.name).length > 4 && text.includes(norm(p.name))).forEach(add);
  // 2) Los de esa comida en Comer: primero los que no son alternativa, con buen precio y cerca
  // it.fc: la comida es en otra ciudad (Toledo en el Plan B del 9 feb): solo sus lugares; esas ciudades no aparecen en los demás días
  const inSlot = PLACES.filter(p => p.when.some(w => w.slot === slot) && (it.fc ? p.key === it.fc : !ONLY_FC.has(p.key)));
  const alt = p => p.when.find(w => w.slot === slot).alt ? 1 : 0;
  inSlot.filter(p => okPrice(p) && !alt(p)).sort((a, b) => score(a) - score(b)).forEach(add);
  // Las alternativas y las más caras, solo si faltan para llegar a 3
  [...inSlot.filter(p => okPrice(p) && alt(p)).sort((a, b) => score(a) - score(b)), ...inSlot.filter(p => !okPrice(p)).sort((a, b) => mid(a) - mid(b))]
    .forEach(p => { if(out.length < MIN_OPTS) add(p); });
  // 3) Si faltan, los de la guía de la ciudad más cercanos (sin cafés ni pastelerías)
  if(out.length < MIN_OPTS && ref && !it.fc) PLACES.filter(p => keys.has(p.key) && p.kind !== 'cafe' && p.ll && dist(p) < 3 && okPrice(p))
    .sort((a, b) => dist(a) - dist(b)).forEach(p => { if(out.length < MIN_OPTS) add(p); });
  return out.map(p => ({name:p.name, type:typeText(p), price:priceText(p), why:whyText(p), rk:p.rk, veg:p.veg, ll:p.ll, url:mapsURL(p), leg:ref && p.ll ? legMin(ref, p.ll) : ''}));
}

// Plan de comidas de un día: opciones por actividad y la lista para el mapa de comida, con letras A, B, C…
const CACHE = new Map();
export function mealPlan(d, i, plan = ''){
  const ck = i + plan;
  if(CACHE.has(ck)) return CACHE.get(ck);
  const per = {}, food = [];
  d.items.forEach((it, idx) => {
    const opts = optionsFor(d, idx); if(!opts.length) return;
    per[idx] = opts.map(o => {
      let f = food.find(x => x.name === o.name);
      if(!f && o.ll){ f = {...o, letter:String.fromCharCode(65 + food.length), meal:mealOf(it)}; food.push(f); }
      return {...o, letter:f ? f.letter : ''};
    });
  });
  // Distancia de cada restaurante a la actividad más cercana del día
  const acts = d.items.filter(it => it.at && it.pt !== 't');
  food.forEach(f => {
    let best = null, km = 1e9;
    acts.forEach(a => { const k = hav(['', a.at[0], a.at[1]], ['', f.ll[0], f.ll[1]]); if(k < km){ km = k; best = a; } });
    f.near = best ? `${legMin(best.at, f.ll)} de ${best.n.replace(/ \(.*\)$/, '')}` : '';
  });
  const out = {per, food};
  CACHE.set(ck, out);
  return out;
}
