// Piezas HTML de un día del itinerario, compartidas por la página Itinerario y la tarjeta «Hoy» de la portada.
import { TICKETS, NOMAP, BUY } from '../../js/data/tickets.js';
import { DAYS } from '../../js/data/days.js';
import { DSTOPS } from '../../js/data/day-stops.js';
import { TRANSIT } from '../../js/data/transit.js';
import { FOODCITY } from '../../js/data/restaurants.js';
import { ext, escapeAttr } from '../../js/lib/dom.js';
import { hav, gmaps } from '../../js/lib/geo.js';
import { fmtD } from '../../js/lib/format.js';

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

// Traslado del día
export const moveHTML = mv => mv
  ? `<div class="move"><strong>${mv.t}</strong>${mv.d} <span>(${mv.dur}; ${mv.pr})</span>${buyHTML(mv)}</div>`
  : '';

// Ciudad de la página Transporte que corresponde a un día (Lucerna y Chur van con Suiza)
export const transitKey = city => { const k = city === 'Chur' ? 'zurich' : FOODCITY[city] === 'lucerna' ? 'zurich' : FOODCITY[city]; return TRANSIT[k] ? k : null; };

// Cómo moverse ese día en transporte público, con enlace a la ciudad en la página Transporte
export const metroHTML = d => {
  if(!d.metro) return '';
  const k = transitKey(d.city);
  return `<div class="metro-day"><strong>🚇 Transporte público</strong>${d.metro}${k ? ` <a class="eat" href="#transporte" data-tr="${k}">Plano y tarifas de ${TRANSIT[k].name} →</a>` : ''}</div>`;
};

const BADGE = {o:'<span class="badge o">Comprar antes</span>', c:'<span class="badge c">✓ Comprado</span>', r:'<span class="badge r">Mejor reservar</span>'};

// Lista de lugares del día con hora (si la hay), precio, marca de reserva y nota
export const itemsHTML = d => `<ul class="items">${d.items.map(it =>
  `<li class="${it[2] || ''}"><span>${it[3] ? `<b class="hr">${it[3]}</b>` : ''}${placeHTML(it[0], d.city)}${BADGE[it[2]] || ''}${it[4] ? `<small class="nt">${it[4]}</small>` : ''}</span><span class="p">${it[1]}</span></li>`).join('')}</ul>`;
