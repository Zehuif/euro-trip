// Almuerzos y cenas por día: la lista de js/data/meals.js con un filtro por columna, como en una planilla.
// En el computador es una tabla; en el teléfono cada fila es una tarjeta (comer.css).
import { MEALS } from '../../js/data/meals.js';
import { DAYS } from '../../js/data/days.js';
import { $ } from '../../js/lib/dom.js';
import { NOW, FIRST, LAST, iso, dayDate } from '../../js/lib/dates.js';

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const MONTH = {ene:0, feb:1};

// «Sáb 9 ene Almuerzo (alt.)» → {key:'2027-01-09', label:'Sáb 9 ene', meal:'Almuerzo', alt:true}
const when = s => s.split('; ').map(w => {
  const [wd, n, m, meal] = w.split(' ');
  return {key:iso(new Date(2027, MONTH[m], +n)), label:`${wd} ${n} ${m}`, meal, alt:w.includes('(alt.)')};
});
const menuKind = s => /^No\b/.test(s) ? 'no' : /^Consultar/.test(s) ? 'ask' : 'yes';
const riceKind = s => s.includes('★') ? 'star' : /^Sí/.test(s) ? 'yes' : /^No\b/.test(s) ? 'no' : 'maybe';
const priceMax = s => Math.max(...(s.match(/\d+/g) || [0]).map(Number));

const R = MEALS.map(([city, name, addr, order, price, menu, rice, w], i) => ({
  i, city, name:name.replace(/\s*★ PARA CUI/, ''), cui:/PARA CUI/.test(name), addr, order, price, menu, rice,
  when:when(w), mk:menuKind(menu), rk:riceKind(rice), max:priceMax(price),
  text:norm([city, name, addr, order].join(' '))
}));
const CITIES = [...new Set(R.map(r => r.city))];
const DATES = [...new Map(R.flatMap(r => r.when).sort((a, b) => a.key.localeCompare(b.key)).map(w => [w.key, w.label]))];
const cityOfDay = Object.fromEntries(DAYS.map(d => [iso(dayDate(d)), d.city]));

const F = {city:'', day:'', meal:'', price:'', menu:'', rice:'', q:''};
let sort = 'when';
const SORTS = {
  when:(a, b) => a.when[0].key.localeCompare(b.when[0].key) || (a.when[0].meal > b.when[0].meal ? 1 : -1),
  name:(a, b) => a.name.localeCompare(b.name, 'es'),
  price:(a, b) => a.max - b.max || a.name.localeCompare(b.name, 'es')
};
const PRICE = {15:r => r.max <= 15, 25:r => r.max <= 25, 30:r => r.max > 25};
const RICE = {any:r => r.rk === 'yes' || r.rk === 'star', star:r => r.rk === 'star'};

// Comidas de una fila que calzan con el día y la comida elegidos
const hits = r => r.when.filter(w => (!F.day || w.key === F.day) && (!F.meal || w.meal === F.meal));
const ok = r => (!F.city || r.city === F.city) && hits(r).length && (!F.price || PRICE[F.price](r))
  && (!F.menu || r.mk === F.menu) && (!F.rice || RICE[F.rice](r)) && (!F.q || r.text.includes(norm(F.q)));

const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
const BADGE = {
  menu:{yes:['ok', 'Sí'], ask:['ask', 'Consultar'], no:['no', 'No']},
  rice:{star:['star', '★ Especialidad'], yes:['ok', 'Sí'], maybe:['ask', 'A veces'], no:['no', 'No']}
};
const badge = (type, k, full) => { const [c, t] = BADGE[type][k]; return `<span class="mb ${c}">${t}</span>${full && full !== t ? `<small>${esc(full.replace(/^(Sí|No)\b[,]?\s*/, '').replace(/^\((.*)\)$/, '$1'))}</small>` : ''}`; };
const mapsURL = r => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${r.name}, ${r.addr}`);

function render(){
  const list = R.filter(ok).sort(SORTS[sort]);
  $('mCount').innerHTML = `<b>${list.length}</b> de ${R.length} restaurantes${Object.values(F).some(Boolean) ? ' <button type="button" class="mclear" data-clear>Quitar filtros</button>' : ''}`;
  document.querySelectorAll('#comidas th[data-sort]').forEach(th => th.setAttribute('aria-sort', th.dataset.sort === sort ? 'ascending' : 'none'));
  $('mRows').innerHTML = list.length ? list.map(r => {
    const h = hits(r);
    return `<tr>
      <td data-l="Ciudad" class="mcity">${esc(r.city)}</td>
      <td data-l="Restaurante" class="mname"><b>${esc(r.name)}</b>${r.cui ? ' <span class="mb cui">Para Cui</span>' : ''}<a href="${mapsURL(r)}" target="_blank" rel="noopener">${esc(r.addr)} ↗</a></td>
      <td data-l="Qué pedir"><div>${esc(r.order)}</div></td>
      <td data-l="Precio p/p" class="mprice"><div>${esc(r.price)}</div></td>
      <td data-l="Menú del día"><div>${badge('menu', r.mk, r.menu)}</div></td>
      <td data-l="Arroz"><div>${badge('rice', r.rk, r.rice)}</div></td>
      <td data-l="Cuándo" class="mwhen"><div>${r.when.map(w => `<span class="${h.includes(w) && (F.day || F.meal) ? 'hit' : ''}">${w.label} · ${w.meal}${w.alt ? ' (alt.)' : ''}</span>`).join('')}</div></td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="mnone">Ningún restaurante cumple todos los filtros. Prueben quitando alguno.</td></tr>';
}

function renderFilters(){
  $('mFilters').innerHTML = `
    <label>Ciudad<select data-k="city">${opt('', 'Todas', F.city)}${CITIES.map(c => opt(c, c, F.city)).join('')}</select></label>
    <label>Día<select data-k="day">${opt('', 'Todos', F.day)}${DATES.map(([k, l]) => opt(k, `${l}${cityOfDay[k] ? ' · ' + cityOfDay[k] : ''}`, F.day)).join('')}</select></label>
    <label>Comida<select data-k="meal">${opt('', 'Almuerzo y cena', F.meal)}${opt('Almuerzo', 'Almuerzo', F.meal)}${opt('Cena', 'Cena', F.meal)}</select></label>
    <label>Precio p/p<select data-k="price">${opt('', 'Todos', F.price)}${opt('15', 'Hasta 15', F.price)}${opt('25', 'Hasta 25', F.price)}${opt('30', 'Más de 25', F.price)}</select></label>
    <label>Menú del día<select data-k="menu">${opt('', 'Todos', F.menu)}${opt('yes', 'Sí', F.menu)}${opt('ask', 'Consultar', F.menu)}${opt('no', 'No', F.menu)}</select></label>
    <label>Arroz<select data-k="rice">${opt('', 'Todos', F.rice)}${opt('any', 'Con arroz', F.rice)}${opt('star', '★ Especialidad', F.rice)}</select></label>
    <label class="mq">Buscar<input type="search" data-k="q" value="${esc(F.q)}" placeholder="Restaurante, plato o dirección"></label>`;
}

export const mealsLink = (key, text) => DATES.some(([k]) => k === key) ? `<a class="eat" href="#comidas" data-meals="${key}">${text}</a>` : '';

// Desde el itinerario o «Hoy»: muestra solo ese día
export function showMealsDay(key){
  Object.keys(F).forEach(k => { F[k] = ''; }); F.day = key;
  renderFilters(); render();
}

export function initComidas(){
  // Durante el viaje parte mostrando el día de hoy
  if(NOW >= FIRST && NOW <= LAST && DATES.some(([k]) => k === iso(NOW))) F.day = iso(NOW);
  renderFilters(); render();
  const box = $('comidas');
  box.addEventListener('change', e => { const k = e.target.dataset.k; if(k){ F[k] = e.target.value; render(); } });
  box.addEventListener('input', e => { if(e.target.dataset.k === 'q'){ F.q = e.target.value.trim(); render(); } });
  box.addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]'); if(th){ sort = th.dataset.sort; render(); return; }
    if(e.target.closest('[data-clear]')){ Object.keys(F).forEach(k => { F[k] = ''; }); renderFilters(); render(); }
  });
  box.addEventListener('keydown', e => { const th = e.target.closest('th[data-sort]'); if(th && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); th.click(); } });
  document.addEventListener('click', e => { const a = e.target.closest('a[data-meals]'); if(a) showMealsDay(a.dataset.meals); });
}
