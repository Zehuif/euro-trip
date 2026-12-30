// Piezas HTML de un día del itinerario, compartidas por la página Itinerario y la tarjeta «Hoy» de la portada.
import { TICKETS, NOMAP, BUY } from '../../js/data/tickets.js';
import { DAYS } from '../../js/data/days.js';
import { DSTOPS, DSTOPS_CUI, stopNumbers } from '../../js/data/day-stops.js';
import { TRANSIT } from '../../js/data/transit.js';
import { FOODCITY } from '../../js/data/restaurants.js';
import { ext, escapeAttr } from '../../js/lib/dom.js';
import { hav, gmaps, routeURL } from '../../js/lib/geo.js';
import { fmtD } from '../../js/lib/format.js';
import { iso, dayDate } from '../../js/lib/dates.js';
import { mealPlan } from '../../js/features/meal-options.js';
import { foodIcons, hasRice, KEY } from '../../pages/comer/comer.js';
import { MARKETS, TRAIN_MARKET, marketURL, marketBtn } from '../../js/data/markets.js';
import { TZ, itemKey, stateClass, controlsHTML, cuiOpen } from '../../js/features/progress.js';
import { dayMaps } from '../mini-map/mini-map.js';

// Nombre del lugar: botón que abre la información de Wikipedia, más enlaces oficiales de entradas si los hay
export function placeHTML(name, city){
  const t = TICKETS.find(x => name.startsWith(x[0]));
  const nm = NOMAP.test(name) ? name : `<button type="button" class="pl" data-q="${escapeAttr(name)}" data-c="${city}">${name}</button>`;
  return nm + (t ? t[1].map(l => ext(l[0] + ' ↗', l[1], 'tk')).join('') : '');
}

export const buyHTML = mv => {
  const b = BUY[mv.route];
  return b ? `<div class="buylinks">Comprar pasajes: ${b.map(l => ext(l[0] + ' ↗', l[1], 'tk')).join('')}</div>` : '';
};

// Aviso del último día en una ciudad: mañana salen del alojamiento a la estación o aeropuerto (grupo dep de js/data/day-stops.js)
export function departHTML(i){
  const cl = (DSTOPS[i] || []).find(c => c.dep); if(!cl) return '';
  const s = cl.s, km = s.slice(1).reduce((a, p, j) => a + hav(s[j], p), 0);
  const next = DAYS[i + 1], trip = next && next.move ? ` Viaje: ${next.move.t}.` : '';
  return `<div class="depart">🧳 <strong>Último día en ${cl.c}.</strong> Mañana${next ? ` (${next.wd} ${next.n} ${next.m})` : ''} salen del alojamiento hacia <b>${s[s.length - 1][0]}</b> (${fmtD(km)}).${trip} ${ext('Cómo llegar ↗', gmaps(cl), '')}</div>`;
}

// Traslado principal del día: título, operador, duración y precio; el detalle va plegado (los pasos están en el recorrido)
export const moveHTML = mv => mv
  ? `<div class="move"><strong>${mv.t}</strong>${mv.op}; ${mv.dur}; ${mv.pr}${mv.d ? `<details><summary>Detalle del traslado</summary>${mv.d}</details>` : ''}${buyHTML(mv)}</div>`
  : '';

// Ciudad de la página Transporte que corresponde a un día (Lucerna y Chur van con Suiza)
export const transitKey = city => { const k = city === 'Chur' ? 'zurich' : FOODCITY[city] === 'lucerna' ? 'zurich' : FOODCITY[city]; return TRANSIT[k] ? k : null; };

// Enlace pequeño al plano y las tarifas de la ciudad, al final del recorrido
export const planoHTML = d => { const k = transitKey(d.city); return k ? `<a class="eat plano" href="#transporte" data-tr="${k}">🚇 Plano y tarifas de ${TRANSIT[k].name} →</a>` : ''; };

const BADGE = {o:'<span class="badge o">★ Reservar</span>', c:'<span class="badge c">✓ Comprado</span>', r:'<span class="badge r">★ Por reservar</span>'};

// «Cómo llegar»: el transporte público va en negrita cuando es la opción recomendada (la primera o la única de cada frase).
// No se destaca si va primero el taxi o la caminata, ni cuando es el plan B («Si están cansados: 🚇 …», «Por su cuenta: …»).
const PUBLIC = /🚇|🚌|🚆|🚋|⛴|🚡|🚠/u;
const ALT = /(?:,|;)? o (?=🚇|🚌|🚆|🚋|⛴|🚡|🚠|🚕|🚶|🚐)/u;
function goHTML(go){
  // Frases: se corta en «. » o «; » fuera de paréntesis (y no en iniciales como «D. Roosevelt»)
  const parts = []; let cur = '', depth = 0;
  for(let i = 0; i < go.length; i++){
    const ch = go[i]; cur += ch; depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    if(!depth && (ch === '.' || ch === ';') && go[i + 1] === ' ' && !/(^|\s)\p{Lu}\.$/u.test(cur)){ parts.push(cur); cur = ''; i++; }
  }
  if(cur) parts.push(cur);
  return parts.map(c => {
    const m = c.match(/^((?:Vuelta|Ida): )?(.*)$/u), pre = m[1] || '', body = m[2];
    if(/^(Si |Para volver|Por su cuenta|Con el tour)/u.test(body)) return c;
    const k = body.search(ALT), first = k < 0 ? body : body.slice(0, k), rest = k < 0 ? '' : body.slice(k);
    const lead = first.match(/^[^\p{L}\d~(]*/u)[0];   // ícono inicial
    return PUBLIC.test(first) && (PUBLIC.test(lead) || /^🚶[^+]*\+/u.test(first)) ? `${pre}<b>${first.replace(/;$/, '')}</b>${first.endsWith(';') ? ';' : ''}${rest}` : c;
  }).join(' ');
}

// Recuadros aparte, fuera del recorrido y del mapa: una alternativa en evaluación (d.alt) o una actividad opcional (d.opt)
export function extraHTML(d){
  const box = (x, cls) => x ? `<div class="xbox ${cls}"><b>${x.t}</b>${x.d ? `<p>${x.d}</p>` : ''}${x.items ? `<ul>${x.items.map(it =>
    `<li><b class="hr">${it.h}</b> ${placeHTML(it.n, d.city)} <span class="p">${it.p}</span>${it.d ? `<small class="nt">${it.d}</small>` : ''}</li>`).join('')}</ul>` : ''}</div>` : '';
  return box(d.alt, 'alt') + box(d.opt, 'opt');
}

// Opciones de restaurante dentro de un almuerzo o cena
// (🍚 arroz, 🥬 verduras de hoja; si ninguna tiene arroz, una línea que lleva a los supermercados de la ciudad)
const optsHTML = (opts, d) => opts && opts.length ? `<ul class="opts">${opts.map(o =>
  `<li>${o.letter ? `<span class="fl">${o.letter}</span>` : ''}<span><a href="${o.url}" target="_blank" rel="noopener">${o.name}</a> ${foodIcons(o)} <span class="ot">${o.type} · ${o.price}${o.leg ? ` · ${o.leg}` : ''}</span><small>${o.why}</small></span></li>`).join('')}</ul>`
  + (opts.some(hasRice) ? '' : `<small class="norice">Sin arroz en estas opciones: ver ${MARKETS[KEY[d.city]] ? `<a class="eat" href="#comer" data-city="${KEY[d.city]}">supermercados</a>` : 'supermercados'} o restaurante asiático cercano</small>`) : '';

// Días con almuerzo en el tren: la tienda de la estación, primera opción
function trainMarketHTML(day){
  const t = TRAIN_MARKET[day], m = t && MARKETS[t[0]].list.find(x => x.n === t[1]);
  return m ? `<p class="trainmk">🛒 <b>Almuerzo del tren:</b> ${m.n}${m.note ? `. ${m.note}` : ''} <a href="${marketURL(m, t[0])}" target="_blank" rel="noopener">${marketBtn(m)} ↗</a></p>` : '';
}

// «Recorrido del día»: una sola lista en orden de hora. Cada actividad: hora, número en el mapa, nombre, marca, detalle,
// cómo llegar desde la anterior, opciones de restaurante, precio, y las casillas para marcarla o anotar.
// Una actividad del recorrido (k: clave para «✓ Hecho» y notas; num: número en el mapa; opts: opciones de restaurante)
const itemHTML = (it, k, num, d, opts = '') =>
  `<li class="${it.mk || ''}${stateClass(k)}" data-k="${escapeAttr(k)}" data-h="${it.h || ''}" data-n="${escapeAttr(it.n)}"><span>${it.h ? `<b class="hr">${it.h}</b>` : ''}${num ? `<span class="anum" title="Número en el mapa">${num}</span>` : ''}${placeHTML(it.n, d.city)}${BADGE[it.mk] || ''}${it.cui ? '<span class="badge cuij">👤 Cui se une</span>' : ''}`
  + `${it.d ? `<small class="nt">${it.d}</small>` : ''}${it.shop ? `<small class="shop">🛍️ ${it.shop}</small>` : ''}${it.go ? `<small class="go">${goHTML(it.go)}</small>` : ''}${opts}</span><span class="p">${it.p === '—' ? '' : it.p}</span><div class="actw">${controlsHTML(k)}</div></li>`;

export function itemsHTML(d, i, pl = ''){
  const day = iso(dayDate(d)), nums = stopNumbers(d), plan = mealPlan(d, i, pl);
  return `<div class="rec" data-day="${day}" data-tz="${TZ[d.cc] || 'Europe/Madrid'}"><h5 class="rech">Recorrido del día</h5>${trainMarketHTML(day)}<ul class="items">${d.items.map((it, j) =>
    itemHTML(it, itemKey(day, it), nums[j], d, optsHTML(plan.per[j], d))).join('')}</ul>${planoHTML(d)}<div class="dsum"></div></div>`;
}

// «👤 Ruta paralela de Cui»: plegada (cerrada por defecto, se recuerda), en morado; sus ítems no suman al costo
// y sus marcas de «✓ Hecho» se guardan aparte (claves «cui:…»). Su mapa solo se dibuja al abrir el bloque.
export function cuiHTML(d, i, withMap = true){
  const c = d.cui; if(!c) return '';
  const day = iso(dayDate(d)), nums = stopNumbers(c);
  return `<details class="cui"${cuiOpen() ? ' open' : ''}><summary>👤 Ruta paralela de Cui (ver)</summary>
    <div class="rec cuirec" data-day="${day}" data-tz="${TZ[d.cc] || 'Europe/Madrid'}"><p class="cuinote">Recorrido de Cui por su cuenta; no suma al costo del día del grupo.</p><ul class="items">${c.items.map((it, j) =>
      itemHTML(it, 'cui:' + itemKey(day, it), nums[j], d)).join('')}</ul><div class="dsum"></div></div>
    ${withMap ? `<div class="minis">${dayMaps(i, [], null, DSTOPS_CUI[i])}</div>` : ''}
    <a class="cuigm" href="${routeURL(c.route, c.city)}" target="_blank" rel="noopener">Ver ruta de Cui en Google Maps ↗</a></details>`;
}
