// Itinerario: tarjeta por día agrupada por etapa, con filtro por etapa y marca de «reservas listas» guardada en el dispositivo.
import { DAYS } from '../../js/data/days.js';
import { ST, CN } from '../../js/data/stages.js';
import { ILL, KEYS } from '../../js/data/illustrations.js';
import { FOODCITY, FOOD_NAMES } from '../../js/data/restaurants.js';
import { $ } from '../../js/lib/dom.js';
import { eur } from '../../js/lib/format.js';
import { iso, dayDate } from '../../js/lib/dates.js';
import { mealsLink } from '../comer/comer.js';
import { readJSON, writeJSON } from '../../js/lib/storage.js';
import { fetchCityPhotos } from '../../js/services/wikipedia.js';
import { departHTML, moveHTML, itemsHTML, extraHTML, cuiHTML } from '../../components/day-card/day-card.js';
import { DSTOPS_B } from '../../js/data/day-stops.js';
import { getPlan, setPlan, setCuiOpen } from '../../js/features/progress.js';
import { mealPlan } from '../../js/features/meal-options.js';
import { KEY } from '../comer/comer.js';
import { refresh as refreshProgress } from '../../js/features/progress.js';
import { todayIndex } from '../../js/lib/dates.js';
import { go } from '../../js/core/router.js';
import { dayMaps, initMinis } from '../../components/mini-map/mini-map.js';
import { showDay } from '../mapa/mapa.js';

const DONE_KEY = 'eurotrip2027-done';
const done = readJSON(DONE_KEY, {});

const stageHead = st => `<div class="stage-head" data-st="${st}" style="--c:${ST[st].c}"><h3>${ST[st].name}</h3><span>${ST[st].desc}</span></div>`;

const eatLinks = (city, key) => {
  const fc = FOODCITY[city], meals = mealsLink(key, 'Almuerzo y cena de este día →'); if(!fc) return meals;
  return `${meals}<a class="eat" href="#comer" data-city="${fc}">Dónde comer en ${FOOD_NAMES[fc]} →</a><a class="eat" href="#tips" data-tip="${fc}">Tips de ${FOOD_NAMES[fc]} →</a>`;
};

// Día con dos versiones (Plan A y Plan B): pestañas arriba; cada plan con su recorrido, mapa y consejo.
// El presupuesto cuenta solo el Plan A (d.cost); el elegido queda guardado en este dispositivo.
function plansHTML(d, i){
  const day = iso(dayDate(d)), b = d.planB, cur = getPlan(day), dB = {...d, items:b.items};
  const pane = (k, html) => `<div class="plan" data-plan="${k}"${cur === k ? '' : ' hidden'}>${html}</div>`;
  return `<div class="plans" role="tablist" aria-label="Elegir plan del día" data-day="${day}">
      <button type="button" role="tab" data-plan="A" aria-selected="${cur === 'A'}">${b.a}</button><button type="button" role="tab" data-plan="B" aria-selected="${cur === 'B'}">${b.b}</button></div>
    <p class="plannote">${b.note}</p>
    ${pane('A', `${itemsHTML(d, i)}${departHTML(i)}<div class="minis">${dayMaps(i, mealPlan(d, i).food, KEY[d.city])}</div><p class="tip">${d.tip}</p>`)}
    ${pane('B', `${itemsHTML(dB, i, 'B')}<div class="minis">${dayMaps(i, mealPlan(dB, i, 'B').food, KEY[d.city], DSTOPS_B[i])}</div><p class="planextra">${b.extra}</p><p class="tip">${b.tip}</p>`)}`;
}

function dayHTML(d, i, pic){
  const s = ST[d.st], id = 'd' + i;
  return `<article class="day${done[id] ? ' done' : ''}" data-st="${d.st}" id="${id}" style="--c:${s.c};--soft:${s.soft}">${pic}
    <div class="date"><span class="wd">${d.wd}</span><span class="n">${d.n}</span><span class="m">${d.m}</span><span class="ppl">${d.ppl} personas</span></div>
    <div class="body">
      <div class="title"><h4>${d.city}</h4><span class="flag"><span class="wx" data-wx="${i}"></span> ${CN[d.cc]}</span></div>
      ${moveHTML(d.move)}
      ${d.planB ? plansHTML(d, i) : `${itemsHTML(d, i)}
      ${departHTML(i)}
      ${cuiHTML(d, i)}
      <div class="minis">${dayMaps(i, mealPlan(d, i).food, KEY[d.city])}</div>`}
      <div class="meta"><span>Dormir en <b>${d.sleep}</b></span>${eatLinks(d.city, iso(dayDate(d)))}<span>Traslados y entradas: <b>~${eur(d.cost)}</b> por persona${d.planB ? ' (Plan A)' : ''}</span></div>
      ${d.planB ? '' : `<p class="tip">${d.tip}</p>`}
      ${extraHTML(d)}
      <button type="button" class="tomap" data-i="${i}">Ver ruta en el mapa</button>
      <label class="check"><input type="checkbox" data-id="${id}" ${done[id] ? 'checked' : ''}> Reservas de este día listas</label>
    </div></article>`;
}

function renderDays(el){
  let lastSt = 0, lastKey = '', html = '';
  DAYS.forEach((d, i) => {
    if(d.st !== lastSt){ html += stageHead(d.st); lastSt = d.st; }
    // Ilustración solo en el primer día de cada ciudad
    const key = KEYS[d.city];
    const pic = (key && key !== lastKey && ILL[key]) ? `<div class="illus" data-k="${key}">${ILL[key]}</div>` : '';
    lastKey = key || lastKey;
    html += dayHTML(d, i, pic);
  });
  el.innerHTML = html;
  initMinis(el);
  refreshProgress(el);
}

// Reemplaza las ilustraciones por fotos reales cuando hay internet (si la foto falla, vuelve la ilustración)
async function loadPhotos(){
  let photos;
  try { photos = await fetchCityPhotos(); } catch(e){ return; }
  document.querySelectorAll('.illus[data-k]').forEach(el => {
    const pg = photos[el.dataset.k]; if(!pg) return;
    const svg = el.innerHTML, label = (/aria-label="([^"]+)"/.exec(svg) || [])[1] || pg.title;
    el.innerHTML = `<figure><img src="${pg.thumbnail.source}" alt="${label}"${pg.thumbnail.width ? ` width="${pg.thumbnail.width}" height="${pg.thumbnail.height}"` : ''} loading="lazy" decoding="async"><figcaption><b>${label}</b><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(pg.pageimage)}" target="_blank" rel="noopener">Foto: Wikimedia Commons</a></figcaption></figure>`;
    el.querySelector('img').addEventListener('error', () => { el.innerHTML = svg; });
  });
}

function initFilters(el){
  const buttons = document.querySelectorAll('.filters button[data-f]');
  buttons.forEach(b => b.addEventListener('click', () => {
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    const f = b.dataset.f;
    el.querySelectorAll('[data-st]').forEach(x => { x.style.display = (f === 'all' || x.dataset.st === f) ? '' : 'none'; });
  }));
}

export function initItinerario(){
  const el = $('days');
  renderDays(el);
  loadPhotos();
  initFilters(el);

  el.addEventListener('change', e => {
    const id = e.target.dataset.id; if(!id) return;
    done[id] = e.target.checked; writeJSON(DONE_KEY, done);
    $(id).classList.toggle('done', e.target.checked);
  });
  el.addEventListener('click', e => { const b = e.target.closest('.tomap'); if(b) showDay(+b.dataset.i, true); });
  // Pestañas Plan A / Plan B: muestra uno, guarda la elección y activa sus mapas
  el.addEventListener('click', e => {
    const t = e.target.closest('.plans button'); if(!t) return;
    const box = t.closest('.plans'), card = box.closest('.body'), k = t.dataset.plan;
    box.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === t));
    card.querySelectorAll('.plan').forEach(p => { p.hidden = p.dataset.plan !== k; });
    setPlan(box.dataset.day, k); initMinis(card); refreshProgress(card);
  });
  // Ruta paralela de Cui: recordar abierto/cerrado; su mapa se activa al abrir
  el.addEventListener('toggle', e => {
    const box = e.target; if(!box.matches || !box.matches('details.cui')) return;
    setCuiOpen(box.open); if(box.open) initMinis(box);
  }, true);
  const t = $('goToday'); if(t) t.addEventListener('click', () => { document.querySelector('.filters button[data-f="all"]')?.click(); go('#d' + todayIndex()); });
}
