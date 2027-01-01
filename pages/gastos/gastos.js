// Gastos: anotar, lista, cuentas por grupo o por persona, y ajustes.
// Cálculos en cuentas.js, datos en guardado.js, fotos en fotos.js, Google Sheets en sincro.js.
import { $, openDialog } from '../../js/lib/dom.js';
import { NOW, iso } from '../../js/lib/dates.js';
import { readJSON, writeJSON } from '../../js/lib/storage.js';
import { TRIP_START } from '../../js/data/travelers.js';
import { CUR, CUR_NAME, CUR_SYM, CATS, catOf, fmt, toCents, centsInput, splitEq, sharesOf, debtShares, needsUsd, toEUR, debts, totals, scaleParts } from './cuentas.js';
import { S, save, uid, put, remove, touchCfg, reset, onLocalChange, all, expenses, pays, people, groups, person, pname, groupOf, gname, membersOf, presentOn, migrateTo, renamePays } from './guardado.js';
import { shrink, putPhoto, dropPhoto } from './fotos.js';
import { sync, queueSync, onSync, connected, connect, disconnect, pendingCount, busy, encodeLink, loadPhoto } from './sincro.js';

const APP_URL = 'https://zehuif.github.io/euro-trip/';
const DRAFT = 'eu27-gastos-borrador';
const MAX_PHOTOS = 4;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => iso(/[?&]hoy=/.test(location.search) ? NOW : new Date());
const dayLabel = d => new Date(d + 'T12:00').toLocaleDateString('es-CL', {weekday:'short', day:'numeric', month:'short'});
const stamp = t => new Date(t).toLocaleString('es-CL', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
const COLORS = ['#2C4FC9', '#167A57', '#A3650A', '#7A4FC9', '#B3261E', '#0F7285'];
const color = id => COLORS[Math.max(0, S.cfg.groups.findIndex(g => g.id === groupOf(id))) % COLORS.length];
const avatar = id => `<span class="g-av" style="background:${color(id)}" aria-hidden="true">${esc(pname(id).slice(0, 1))}</span>`;
const isDec = v => String(v).replace('.', ',');
// Persona con su grupo, si el grupo tiene otro nombre
const fullName = id => esc(pname(id)) + (gname(groupOf(id)) !== pname(id) ? ` <small>${esc(gname(groupOf(id)))}</small>` : '');
const pressed = on => `aria-pressed="${!!on}"`;
const seg = (attr, opts, cur) => `<div class="g-seg">${opts.map(([v, n]) => `<button type="button" data-${attr}="${v}" ${pressed(v === cur)}>${n}</button>`).join('')}</div>`;

let view = 'new', toastT;
function toast(msg){
  const t = $('gToast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
async function share(text, done){
  if(navigator.share) try { await navigator.share({text}); return; } catch(e){ if(e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast(done); } catch(e){ prompt('Copien este texto:', text); }
}

/* ---------- Quién está anotando ---------- */
let allNames = false, choosing = false;
function syncLabel(){
  if(!connected()) return ['off', 'Sin planilla'];
  if(!navigator.onLine) return ['wait', pendingCount() ? `Sin señal · ${pendingCount()} por subir` : 'Sin señal'];
  if(busy) return ['wait', 'Sincronizando…'];
  if(S.err) return ['bad', 'No sincronizó'];
  return pendingCount() ? ['wait', `${pendingCount()} por subir`] : ['ok', 'Al día'];
}
function renderMe(){
  const ask = !person(S.me) || choosing;
  $('gMain').hidden = ask;
  if(ask){
    const list = people().filter(p => allNames || S.cfg.writers.includes(p.id));
    $('gMe').innerHTML = `<div class="g-card g-who"><h3>¿Quién está anotando?</h3><p>Cada gasto queda con el nombre de quien lo anotó. Se elige una vez por teléfono.</p>
      ${list.map(p => `<button type="button" class="g-name" data-me="${esc(p.id)}">${avatar(p.id)}<span>${fullName(p.id)}</span></button>`).join('')}
      ${allNames ? '' : '<button type="button" class="g-link" data-do="names">Soy otra persona</button>'}</div>`;
    return;
  }
  const [cls, txt] = syncLabel();
  $('gMe').innerHTML = `<div class="g-me"><button type="button" class="g-iam" data-do="who" aria-label="Anotando como ${esc(pname(S.me))}. Cambiar de persona">${avatar(S.me)}<span><small>Anotando como</small><b>${esc(pname(S.me))}</b></span><em>Cambiar</em></button>
    <button type="button" class="g-sync ${cls}" data-do="sync">${txt}</button></div>`;
}

/* ---------- Anotar ---------- */
let F;
// Con tarjeta la deuda queda en dólares, que es lo que se le cobra a quien pagó
const payWith = (pay, cur) => ({pay, dcur:pay === 'card' ? 'USD' : cur});
const TIPS = [5, 10, 12.5, 15];
const bill = () => toCents(F.total) || (F.mode === 'each' ? sumOwn() : 0);
const tipCents = () => F.pct ? Math.round(bill() * F.pct / 100) : toCents(F.tip) || 0;
const blank = () => ({id:null, date:today(), place:'', cat:'rest', cur:'EUR', dcur:'EUR', total:'', usd:'', payer:S.me, people:presentOn(today(), TRIP_START), auto:true,
  mode:'eq', by:'per', own:{}, xmode:'prop', note:'', paid:false, photos:[], more:false, tip:'', pct:0, tmode:'prop', ...payWith(S.pay || 'cash', 'EUR')});
const isEmpty = () => !F.id && !F.total && !F.place.trim() && !F.photos.length && !Object.keys(F.own).length && !F.note;
const keep = () => writeJSON(DRAFT, isEmpty() ? null : F);   // al abrir la cámara, el teléfono puede recargar la página
// Las claves de F.own son personas (by 'per') o grupos (by 'fam')
const ownKeys = () => F.by === 'fam' ? groups().map(g => g.id).filter(g => F.people.some(p => groupOf(p) === g)) : F.people;
const inGroup = g => F.people.filter(p => groupOf(p) === g);
const sumOwn = () => ownKeys().reduce((a, k) => a + (toCents(F.own[k]) || 0), 0);

// Arma el gasto a partir del formulario
function draft(){
  const old = S.items[F.id], order = people().map(p => p.id).filter(p => F.people.includes(p)), total = bill(), tip = tipCents(), rates = S.cfg.rates;
  const it = {date:F.date, place:F.place.trim(), cat:F.cat, cur:F.cur, dcur:F.dcur, payer:F.payer, mode:F.mode, people:order, total:total + tip, pay:F.pay, note:F.note.trim(), photos:[...F.photos],
    rate:old?.cur === F.cur ? old.rate : rates[F.cur]};
  if(tip){ it.tip = tip; it.tmode = F.tmode; }
  if(F.mode === 'fam') it.fams = Object.fromEntries(order.map(p => [p, groupOf(p)]));
  if(F.mode === 'each'){
    it.shares = F.by === 'fam'
      ? Object.assign({}, ...ownKeys().map(g => splitEq(toCents(F.own[g]) || 0, inGroup(g))))
      : Object.fromEntries(order.map(p => [p, toCents(F.own[p]) || 0]));
    it.extra = Math.max(0, total - sumOwn()); it.xmode = F.xmode;
  }
  if(F.dcur !== F.cur){
    it.xr = old?.cur === F.cur && old.dcur === F.dcur && old.xr ? old.xr : rates[F.cur] / rates[F.dcur];
  }
  if(F.pay === 'card' && F.cur !== 'USD' && toCents(F.usd)) it.usd = toCents(F.usd);
  if(F.paid) it.paid = true;
  return it;
}
function problem(it, strict){
  const typed = [F.total, F.pct ? '' : F.tip, F.pay === 'card' && F.cur !== 'USD' ? F.usd : '', ...(F.mode === 'each' ? ownKeys().map(k => F.own[k]) : [])];
  if(typed.some(v => Number.isNaN(toCents(v)))) return 'Hay un monto mal escrito. Usen solo números, por ejemplo 12,50.';
  if(F.mode === 'each' && toCents(F.total) && sumOwn() > toCents(F.total)) return `Los consumos suman ${fmt(sumOwn(), F.cur)}, más que el total de ${fmt(toCents(F.total), F.cur)}.`;
  if(!strict) return '';
  if(!bill()) return F.mode === 'each' ? 'Falta cuánto consumió cada uno.' : 'Falta el monto total.';
  if(!it.place) return 'Falta el lugar o qué compraron.';
  if(!it.people.length) return 'Marquen al menos a una persona.';
  if(F.mode === 'each' && !sumOwn()) return 'Falta cuánto consumió cada uno.';
  return '';
}

function renderNew(){
  const multi = groups().filter(g => membersOf(g.id).length > 1), solo = groups().filter(g => membersOf(g.id).length === 1);
  const chip = id => `<button type="button" class="g-chip" data-person="${esc(id)}" ${pressed(F.people.includes(id))}>${esc(pname(id))}</button>`;
  const here = presentOn(F.date, TRIP_START), old = S.items[F.id];
  const payers = [S.me, ...people().map(p => p.id).filter(p => p !== S.me)];
  $('gView').innerHTML = `
  ${old ? `<div class="g-note">Corrigiendo un gasto que anotó <b>${esc(pname(old.by))}</b>. <button type="button" class="g-link" data-do="cancel">Cancelar</button></div>` : ''}
  <div class="g-card">
    <label class="g-l" for="gTotal">Total de la cuenta <small>sin la propina que agreguen aparte</small></label>
    <input id="gTotal" class="g-big" inputmode="decimal" autocomplete="off" placeholder="0,00" data-f="total" value="${esc(F.total)}">
    ${seg('cur', [['EUR', '€ Euro'], ['CHF', 'CHF Franco'], ['USD', 'US$ Dólar']], F.cur)}
    <label class="g-l" for="gPlace">Lugar o qué compraron</label>
    <input id="gPlace" autocomplete="off" list="gPlaces" placeholder="Ej.: Trattoria Za Za" data-f="place" value="${esc(F.place)}">
    <datalist id="gPlaces">${[...new Set(expenses().map(i => i.place))].slice(0, 60).map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="g-cats">${CATS.map(([id, n, ic]) => `<button type="button" data-cat="${id}" ${pressed(F.cat === id)}><span>${ic}</span>${n}</button>`).join('')}</div>
    <label class="g-l" for="gDate">Fecha${F.date !== today() ? ' <em>(no es hoy)</em>' : ''}</label>
    <input id="gDate" type="date" data-f="date" value="${esc(F.date)}">
  </div>
  <div class="g-card">
    <h3>¿Quién pagó?</h3>
    <div class="g-chips">${payers.map(p => `<button type="button" class="g-chip one" data-payer="${esc(p)}" ${pressed(F.payer === p)}>${esc(pname(p))}${p === S.me ? ' (yo)' : ''}</button>`).join('')}</div>
    <h3 class="g-mt">¿Cómo pagó?</h3>
    ${seg('paywith', [['cash', '💶 Efectivo'], ['card', '💳 Tarjeta']], F.pay)}
    ${F.pay === 'card' && F.cur !== 'USD' ? `<label class="g-l" for="gUsd">Cobrado en la tarjeta, en US$</label><input id="gUsd" inputmode="decimal" autocomplete="off" placeholder="0,00" data-f="usd" value="${esc(F.usd)}">
    <p class="g-hint">Es el monto en dólares que muestra la app del banco. Si todavía no aparece, guarden igual y agréguenlo después con «Corregir».</p>` : ''}
    <p class="g-rate" id="gRate"></p>
  </div>
  <div class="g-card">
    <h3>¿Para quiénes es? <small>${F.people.length} de ${people().length}</small></h3>
    <div class="g-chips g-quick"><button type="button" class="g-chip" data-set="all" ${pressed(here.length === F.people.length && here.every(p => F.people.includes(p)))}>Todos${here.length < people().length ? ` los de ese día (${here.length})` : ''}</button>
      <button type="button" class="g-chip ghost" data-set="none">Ninguno</button></div>
    ${multi.map(g => { const m = membersOf(g.id), n = inGroup(g.id).length;
      return `<div class="g-fam"><button type="button" class="g-chip fam" data-fam="${esc(g.id)}" aria-pressed="${n === m.length ? 'true' : n ? 'mixed' : 'false'}">${esc(g.name)}</button><div class="g-chips">${m.map(chip).join('')}</div></div>`; }).join('')}
    ${solo.length ? `<div class="g-chips g-solo">${solo.map(g => chip(membersOf(g.id)[0])).join('')}</div>` : ''}
    <h3 class="g-mt">¿Cómo se divide?</h3>
    ${seg('mode', [['eq', 'Igual por persona'], ['fam', 'Igual por grupo'], ['each', 'Cada uno lo suyo']], F.mode)}
    ${F.mode === 'each' ? renderOwn() : ''}
    <h3 class="g-mt">Propina o servicio <small>opcional</small></h3>
    <div class="g-tip"><div class="g-chips">${TIPS.map(n => `<button type="button" class="g-chip one" data-pct="${n}" ${pressed(F.pct === n)}>${isDec(n)} %</button>`).join('')}</div>
      <input id="gTip" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Monto de la propina" data-f="tip" value="${esc(F.tip)}"></div>
    <div id="gTipHow" ${F.mode === 'eq' ? 'hidden' : ''}><span class="g-l">La propina se reparte</span>${seg('tmode', [['prop', 'Proporcional al consumo'], ['eq', 'Todos por igual']], F.tmode)}</div>
    <div id="gSum" aria-live="polite"></div>
  </div>
  <div class="g-card">
    <h3>Foto de la boleta <small>opcional</small></h3>
    <div class="g-photos">${F.photos.map(k => `<div class="g-ph"><button type="button" class="g-thumb" data-photo="${esc(k)}" aria-label="Ver foto"></button><button type="button" class="g-x" data-unphoto="${esc(k)}" aria-label="Quitar foto">✕</button></div>`).join('')}
      ${F.photos.length < MAX_PHOTOS ? '<button type="button" class="g-addph" data-do="photo"><span>📷</span>Agregar foto</button>' : ''}</div>
    <details class="g-more" ${F.more ? 'open' : ''}><summary>Más opciones</summary>
      <label class="g-l" for="gNote">Nota</label><input id="gNote" autocomplete="off" data-f="note" value="${esc(F.note)}">
      <span class="g-l">La deuda queda en</span>${seg('dcur', CUR.map(c => [c, CUR_SYM[c] + ' ' + CUR_NAME[c]]), F.dcur)}
      <label class="g-check"><input type="checkbox" id="gPaid" ${F.paid ? 'checked' : ''}><span><b>Ya está saldado</b><small>Cada uno ya pagó su parte: queda registrado, pero nadie debe nada.</small></span></label>
    </details>
  </div>
  <div class="g-save"><p class="g-err" id="gErr" role="alert"></p><button type="button" class="g-btn" data-do="save"></button></div>`;
  renderSum(); loadThumbs($('gView'));
}
function renderOwn(){
  const label = k => F.by === 'fam' ? `${esc(gname(k))}${membersOf(k).length > 1 ? ` <small>${inGroup(k).map(p => esc(pname(p))).join(', ')}</small>` : ''}` : fullName(k);
  return `<div class="g-own">${seg('by', [['per', 'Monto por persona'], ['fam', 'Monto por grupo']], F.by)}
    ${ownKeys().length ? ownKeys().map(k => `<label class="g-ownrow"><span>${label(k)}</span><input inputmode="decimal" autocomplete="off" placeholder="0,00" data-own="${esc(k)}" value="${esc(F.own[k] || '')}"></label>`).join('') : '<p class="g-hint">Marquen arriba quiénes participan.</p>'}
    <div id="gExtra"></div></div>`;
}
// Resumen, avisos y botón: se actualizan al escribir, sin volver a dibujar los campos
function renderSum(){
  const it = draft(), err = problem(it, false), ok = !err && it.total && it.people.length, sh = ok ? debtShares(it) : {};
  const gs = groups().filter(g => it.people.some(p => groupOf(p) === g.id));
  if(F.pct) $('gTip').value = centsInput(tipCents());
  $('gTipHow').hidden = F.mode === 'eq' || !tipCents();
  $('gSum').innerHTML = !ok ? '' : `<div class="g-sum">${it.tip ? `<p class="g-top">Cuenta ${fmt(it.total - it.tip, it.cur)} + propina ${fmt(it.tip, it.cur)} = <b>${fmt(it.total, it.cur)}</b>${F.mode === 'eq' ? '. La propina va igual para todos.' : ''}</p>` : ''}${gs.map(g => { const m = it.people.filter(p => groupOf(p) === g.id), multi = membersOf(g.id).length > 1;
    return `<div><b>${esc(g.name)}</b><b>${fmt(m.reduce((a, p) => a + sh[p], 0), it.dcur)}</b></div>${multi ? `<p>${m.map(p => `${esc(pname(p))} ${fmt(sh[p], it.dcur)}`).join(' · ')}</p>` : ''}`; }).join('')}
    <p class="g-to">${it.paid ? 'Ya está saldado: nadie debe nada.' : `Se lo deben a <b>${esc(pname(it.payer))}</b>, que pagó ${fmt(it.total, it.cur)}.`}</p></div>`;
  const ex = $('gExtra');
  if(ex) ex.innerHTML = ok && it.extra && sumOwn() ? `<div class="g-warn"><b>Faltan ${fmt(it.extra, it.cur)}</b> para llegar al total. Si es un plato compartido o el servicio ya incluido, se reparte:
    ${seg('x', [['prop', 'Según lo que consumió'], ['eq', 'En partes iguales']], F.xmode)}</div>` : '';
  $('gRate').textContent = F.dcur === F.cur ? '' : F.dcur === 'USD' && it.usd && it.total ? `Cambio real de la tarjeta: 1 ${CUR_SYM[F.cur]} = ${isDec((it.usd / it.total).toFixed(4))} US$ (${fmt(it.usd, 'USD')} por ${fmt(it.total, it.cur)}${it.tip ? ', con propina. Si la propina fue en efectivo, anótenla como otro gasto' : ''}).`
    : `${F.pay === 'card' && F.dcur === 'USD' ? 'Por ahora, cambio aproximado' : 'Cambio de Ajustes'}: 1 ${CUR_SYM[F.cur]} = ${isDec(it.xr.toFixed(4))} ${CUR_SYM[F.dcur]}.`;
  $('gErr').textContent = err;
  document.querySelector('.g-save .g-btn').textContent = `${F.id ? 'Guardar cambios' : 'Guardar'}${it.total ? ' ' + fmt(it.total, it.cur) : ''} como ${pname(S.me)}`;
}
// Al cambiar quiénes participan, se olvidan los montos de quienes salieron
function setPeople(list){ F.people = people().map(p => p.id).filter(p => list.includes(p)); F.auto = false; const k = ownKeys(); Object.keys(F.own).forEach(x => { if(!k.includes(x)) delete F.own[x]; }); }

function saveExpense(){
  const it = draft(), err = problem(it, true);
  if(err){ $('gErr').textContent = err; return; }
  const old = S.items[F.id], now = Date.now();
  const rec = {...it, id:F.id || uid(), by:old?.by || S.me, created:old?.created || now};
  if(old) rec.ed = {by:S.me, on:now};
  rec.photos.forEach(k => { if(!old?.photos?.includes(k) && !S.photoQueue.includes(k)) S.photoQueue.push(k); });
  S.pay = rec.pay;   // la próxima vez parte con la misma forma de pago
  put(rec);
  F = blank(); keep();
  toast(old ? 'Cambios guardados' : `Guardado: ${rec.place}, ${fmt(rec.total, rec.cur)}`);
  show(old ? 'list' : 'new');
}
function edit(id, copy){
  const it = S.items[id];
  F = {...blank(), id:copy ? null : id, date:copy ? today() : it.date, place:it.place, cat:it.cat, cur:it.cur, dcur:it.dcur, pay:it.pay || (it.usd ? 'card' : 'cash'), total:centsInput(it.total - (it.tip || 0)), tip:centsInput(it.tip), pct:0, tmode:it.tmode || 'prop', usd:copy ? '' : centsInput(it.usd),
    payer:it.payer, people:[...it.people], auto:false, mode:it.mode, xmode:it.xmode || 'prop', note:it.note, paid:!!it.paid, photos:copy ? [] : [...(it.photos || [])],
    own:it.mode === 'each' ? Object.fromEntries(Object.entries(it.shares).filter(x => x[1]).map(([k, v]) => [k, centsInput(v)])) : {}};
  F.more = !!(F.note || F.paid || F.dcur !== payWith(F.pay, F.cur).dcur);
  keep(); $('gDlg').close(); show('new');
}
async function addPhotos(files){
  let bad = 0;
  for(const f of [...files].slice(0, MAX_PHOTOS - F.photos.length)){
    try { const k = uid(); await putPhoto(k, await shrink(f)); F.photos.push(k); } catch(e){ bad++; }
  }
  keep(); if(view === 'new') renderNew();
  if(bad) toast('No se pudo leer la foto. Prueben con otra.');
}
function loadThumbs(root){
  root.querySelectorAll('[data-photo]').forEach(async b => {
    try { const u = await loadPhoto(b.dataset.photo); if(u){ b.style.backgroundImage = `url(${u})`; b.classList.add('ok'); } else b.textContent = 'Sin foto en este teléfono'; }
    catch(e){ b.textContent = navigator.onLine ? 'Todavía no se sube' : 'Se ve con señal'; }
  });
}

/* ---------- Lista ---------- */
let q = '', who = '';
const involves = (it, id) => it.payer === id || it.people.includes(id);
function renderList(){
  $('gView').innerHTML = `<input class="g-search" id="gQ" type="search" placeholder="Buscar un lugar o una nota" aria-label="Buscar" value="${esc(q)}">
    <div class="g-strip">${[['', 'Todos'], ...people().map(p => [p.id, pname(p.id)])].map(([id, n]) => `<button type="button" class="g-chip" data-who="${esc(id)}" ${pressed(who === id)}>${esc(n)}</button>`).join('')}</div><div id="gItems"></div>`;
  renderItems();
}
function renderItems(){
  const items = expenses().filter(i => (!who || involves(i, who)) && (!q || (i.place + ' ' + i.note).toLowerCase().includes(q.toLowerCase())));
  let day = '';
  $('gItems').innerHTML = items.length ? `<p class="g-count">${items.length} ${items.length === 1 ? 'gasto' : 'gastos'} · ${fmt(items.reduce((a, i) => a + toEUR(i), 0))} aprox.</p>` + items.map(i => {
    const head = i.date !== day ? `<h4 class="g-day">${dayLabel(day = i.date)}</h4>` : '';
    return head + `<button type="button" class="g-item" data-open="${esc(i.id)}"><span class="g-ic">${catOf(i.cat)[2]}</span><span class="g-mid"><b>${esc(i.place)}</b>
      <small>Pagó ${esc(pname(i.payer))} · anotó ${esc(pname(i.by))}</small><small>${forWhom(i)}${i.photos?.length ? ' · 📷' : ''}${i.paid ? ' · saldado' : ''}${needsUsd(i) ? ' · <em>falta el cobro en US$</em>' : ''}${connected() && S.queue.includes(i.id) ? ' · <em>por subir</em>' : ''}</small></span>
      <span class="g-amt">${fmt(i.total, i.cur)}${who && i.people.includes(who) ? `<small>${esc(pname(who))}: ${fmt(sharesOf(i)[who], i.cur)}</small>` : ''}</span></button>`;
  }).join('') : `<p class="g-empty">${expenses().length ? 'Ningún gasto coincide.' : 'Todavía no hay gastos. Anoten el primero en «Anotar».'}</p>`;
}
// «Familia Fu, Jing» en vez de la lista completa de nombres
function forWhom(i){
  if(i.people.length === people().length) return 'Para todos';
  return 'Para ' + groups().flatMap(g => { const m = membersOf(g.id), on = m.filter(p => i.people.includes(p)); return on.length === m.length ? [g.name] : on.map(pname); }).map(esc).join(', ');
}
function openItem(id){
  const i = S.items[id]; if(!i || i.del) return;
  const sh = debtShares(i);
  $('gDlg').innerHTML = `<button type="button" class="g-close" data-do="close" aria-label="Cerrar">✕</button><h3>${catOf(i.cat)[2]} ${esc(i.place)}</h3><p class="g-total">${fmt(i.total, i.cur)}${i.usd ? ` <small>${fmt(i.usd, 'USD')} en la tarjeta</small>` : ''}</p>
    <dl><dt>Fecha</dt><dd>${dayLabel(i.date)}</dd><dt>Pagó</dt><dd>${esc(pname(i.payer))}${i.pay ? (i.pay === 'card' ? ', con tarjeta' : ', en efectivo') : ''}</dd>${i.usd ? `<dt>Cambio</dt><dd>1 ${CUR_SYM[i.cur]} = ${isDec((i.usd / i.total).toFixed(4))} US$</dd>` : needsUsd(i) ? '<dt>Cambio</dt><dd>Aproximado: falta el cobro en US$</dd>' : ''}${i.tip ? `<dt>Propina</dt><dd>${fmt(i.tip, i.cur)}, ${i.mode === 'eq' || i.tmode === 'eq' ? 'todos por igual' : 'proporcional'}</dd>` : ''}<dt>Anotó</dt><dd>${esc(pname(i.by))}, ${stamp(i.created)}</dd>
    ${i.ed ? `<dt>Corrigió</dt><dd>${esc(pname(i.ed.by))}, ${stamp(i.ed.on)}</dd>` : ''}${i.note ? `<dt>Nota</dt><dd>${esc(i.note)}</dd>` : ''}${i.paid ? '<dt>Estado</dt><dd>Ya saldado</dd>' : ''}</dl>
    <h4>Parte de cada uno</h4><div class="g-sum">${i.people.map(p => `<div><span>${fullName(p)}</span><b>${fmt(sh[p], i.dcur)}</b></div>`).join('')}</div>
    ${i.photos?.length ? `<div class="g-photos">${i.photos.map(k => `<button type="button" class="g-thumb big" data-photo="${esc(k)}" aria-label="Ver foto de la boleta">Cargando…</button>`).join('')}</div>` : ''}
    <div class="g-acts"><button type="button" class="g-btn" data-edit="${esc(id)}">Corregir</button><button type="button" class="g-btn sec" data-copy="${esc(id)}">Repetir</button><button type="button" class="g-btn bad" data-del="${esc(id)}">Eliminar</button></div>`;
  openDialog($('gDlg')); loadThumbs($('gDlg'));
}
async function openPhoto(key){
  let u; try { u = await loadPhoto(key); } catch(e){}
  if(!u) return;
  $('gDlg').innerHTML = `<button type="button" class="g-close" data-do="close" aria-label="Cerrar">✕</button><img class="g-full" src="${u}" alt="Boleta" decoding="async">`;
  openDialog($('gDlg'));
}

/* ---------- Cuentas ---------- */
let mode = 'fam', sel = '';
const keyOf = id => mode === 'fam' ? groupOf(id) : id;
const ename = k => mode === 'fam' ? gname(k) : pname(k);
let shown = [];   // deudas en pantalla, para el botón «Ya se pagó»
function renderBal(){
  const items = all(), ex = expenses(), T = totals(ex, keyOf), keys = mode === 'fam' ? groups().map(g => g.id) : people().map(p => p.id);
  if(!keys.includes(sel)) sel = '';
  shown = debts(items, keyOf).filter(d => !sel || d.from === sel || d.to === sel);
  const mx = Math.max(1, ...CATS.map(c => ex.filter(i => i.cat === c[0]).reduce((a, i) => a + toEUR(i), 0)));
  const total = ex.reduce((a, i) => a + toEUR(i), 0);
  const detail = d => d.det.map(([i, v]) => `<div><span>${i.kind === 'pay' ? `Pago del ${dayLabel(i.date)}` : `${esc(i.place)}, ${dayLabel(i.date)}${v < 0 ? ` (pagó ${esc(pname(i.payer))})` : ''}`}</span><span>${v < 0 ? '−' : ''}${fmt(Math.abs(v), d.cur)}</span></div>`).join('');
  const mine = sel ? ex.map(i => [i, i.people.filter(p => keyOf(p) === sel)]).filter(x => x[1].length) : [];
  $('gView').innerHTML = `${seg('bal', [['fam', 'Por grupo'], ['per', 'Por persona']], mode)}
    <div class="g-strip">${[['', 'Todos'], ...keys.map(k => [k, ename(k)])].map(([k, n]) => `<button type="button" class="g-chip" data-sel="${esc(k)}" ${pressed(sel === k)}>${esc(n)}</button>`).join('')}</div>
    <div class="g-card"><h3>Quién le debe a quién</h3>
      ${ex.some(needsUsd) ? `<p class="g-warn">Montos en US$ aproximados: falta el cobro de la tarjeta en ${ex.filter(needsUsd).map(i => `<b>${esc(i.place)}</b>`).join(', ')}.</p>` : ''}${shown.length ? shown.map((d, n) => `<details class="g-debt"><summary><span><b>${esc(ename(d.from))}</b> le debe a <b>${esc(ename(d.to))}</b></span><b class="g-num">${fmt(d.amt, d.cur)}</b></summary>
        <div class="g-sum">${detail(d)}</div><div class="g-payacts"><button type="button" class="g-btn sec" data-pay="${n}">Ya se pagó</button><button type="button" class="g-link" data-part="${n}">Pagó una parte</button></div></details>`).join('') + '<p class="g-hint">Toquen una línea para ver de qué gastos sale y marcarla como pagada. Cada moneda va aparte.</p><button type="button" class="g-btn sec wide" data-do="wa">Enviar por WhatsApp</button>'
      : `<p class="g-empty">${ex.length ? 'Están al día: nadie debe nada.' : 'Todavía no hay gastos.'}</p>`}</div>
    ${sel ? `<div class="g-card"><h3>Cuenta de ${esc(ename(sel))}</h3>${mine.length ? `<div class="g-sum">${mine.map(([i, m]) => { const sh = sharesOf(i); return `<div><span>${esc(i.place)} <small>${dayLabel(i.date)}</small></span><b>${fmt(m.reduce((a, p) => a + sh[p], 0), i.cur)}</b></div>`; }).join('')}
      <div class="g-tot"><b>Total en euros aprox.</b><b>${fmt(T[sel]?.used)}</b></div></div>` : '<p class="g-empty">Sin gastos.</p>'}</div>`
    : `<div class="g-card"><h3>Gasto total: ${fmt(total)} <small>en euros aprox.</small></h3><div class="g-grid"><small></small><small>Gastó</small><small>Pagó</small>${keys.map(k => `<button type="button" class="g-link" data-sel="${esc(k)}">${esc(ename(k))}</button><b>${fmt(T[k]?.used)}</b><span>${fmt(T[k]?.paid)}</span>`).join('')}</div></div>
      ${total ? `<div class="g-card"><h3>Por categoría</h3>${CATS.map(([id, n, ic]) => { const v = ex.filter(i => i.cat === id).reduce((a, i) => a + toEUR(i), 0); return v ? `<div class="g-bar"><span>${ic} ${n}</span><b>${fmt(v)}</b><i style="width:${v / mx * 100}%"></i></div>` : ''; }).join('')}</div>` : ''}`}
    ${pays().length ? `<div class="g-card"><h3>Pagos registrados</h3>${pays().map(p => `<div class="g-pay"><span>${p.partial ? `<b>${esc(p.fromName)}</b> le pagó ${fmt(p.amt, p.cur)} a <b>${esc(p.toName)}</b> (parte de ${fmt(p.total, p.cur)})` : `<b>${esc(p.fromName)}</b> le pagó a <b>${esc(p.toName)}</b>`}<small>${dayLabel(p.date)} · registró ${esc(pname(p.by))}</small></span><b class="g-num">${fmt(p.amt, p.cur)}</b><button type="button" class="g-link" data-unpay="${esc(p.id)}">Deshacer</button></div>`).join('')}</div>` : ''}`;
}
function markPaid(d){
  if(!confirm(`¿Registrar que ${ename(d.from)} ya le pagó ${fmt(d.amt, d.cur)} a ${ename(d.to)}?`)) return;
  put({id:uid(), kind:'pay', date:today(), cur:d.cur, amt:d.amt, parts:d.parts, fromName:ename(d.from), toName:ename(d.to), by:S.me, created:Date.now()});
  toast('Pago registrado'); renderBal();
}
// Pago de una parte: el monto va en la moneda de la deuda y descuenta en proporción de cada gasto que la forma
function markPart(d){
  const v = prompt(`Pagó una parte · Deuda: ${fmt(d.amt, d.cur)}\n¿Cuánto le pagó ${ename(d.from)} a ${ename(d.to)}? (en ${CUR_NAME[d.cur]})`, '');
  if(v == null || !v.trim()) return;
  const c = toCents(v);
  if(!Number.isFinite(c) || c <= 0) return toast('Escriban un monto válido, por ejemplo 50 o 50,25');
  if(c > d.amt) return toast('El pago es mayor que la deuda');
  if(c === d.amt) return markPaid(d);
  if(!confirm(`¿Registrar que ${ename(d.from)} le pagó ${fmt(c, d.cur)} de ${fmt(d.amt, d.cur)} a ${ename(d.to)}?`)) return;
  put({id:uid(), kind:'pay', date:today(), cur:d.cur, amt:c, parts:scaleParts(d.parts, c), partial:true, total:d.amt, fromName:ename(d.from), toName:ename(d.to), by:S.me, created:Date.now()});
  toast('Pago registrado'); renderBal();
}
const balanceText = () => `Cuentas del viaje al ${dayLabel(today())}${sel ? ` · ${ename(sel)}` : ''}:\n` + shown.map(d => `• ${ename(d.from)} le debe ${fmt(d.amt, d.cur)} a ${ename(d.to)}`).join('\n');

/* ---------- Ajustes ---------- */
let opened = new Set(), connecting = false, formErr = '', typed = ['', ''];
function renderCfg(){
  const det = (id, title, body) => `<details class="g-card g-set" data-det="${id}" ${opened.has(id) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
  $('gView').innerHTML = `<div class="g-card"><h3>Google Sheets</h3>${connected() ? `<p>${S.err ? `<span class="g-err">No se pudo sincronizar: ${esc(S.err)}.</span>` : `Conectado.${S.last ? ` Última sincronización: ${stamp(S.last)}.` : ''}`}${pendingCount() ? ` Por subir: ${S.queue.length} cambios y ${S.photoQueue.length} fotos.` : ''}</p>
      <button type="button" class="g-btn wide" data-do="invite">Invitar a los demás</button><p class="g-hint">El enlace conecta el teléfono que lo abre. Lleva la clave: envíenlo solo al grupo de la familia.</p>
      <div class="g-acts"><button type="button" class="g-btn sec" data-do="sync">Sincronizar ahora</button><button type="button" class="g-btn bad" data-do="off">Desconectar</button></div>`
    : `<p>Sin conectar, los gastos quedan solo en este teléfono. Peguen el enlace de conexión que les enviaron, o la dirección de Apps Script y su clave.</p>
      <label class="g-l" for="gUrl">Enlace o dirección</label><input id="gUrl" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…" value="${esc(typed[0])}">
      <label class="g-l" for="gKey">Clave <small>(no hace falta con el enlace)</small></label><input id="gKey" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(typed[1])}">
      <p class="g-err" id="gCErr" role="alert">${esc(formErr)}</p><button type="button" class="g-btn wide" data-do="connect" ${connecting ? 'disabled' : ''}>${connecting ? 'Conectando…' : 'Conectar'}</button>
      <p class="g-hint">¿Es la primera vez? Los pasos están en <a href="https://github.com/Zehuif/euro-trip/blob/main/google-sheets/INSTRUCCIONES.md" target="_blank" rel="noopener">las instrucciones</a>.</p>`}</div>
    ${det('people', 'Personas y grupos', `<p class="g-hint">«Desde» y «hasta» son los días en que cada persona está en el viaje: así «Todos» marca solo a quienes están ese día. Los cambios se comparten con los demás teléfonos.</p>
      <span class="g-l">Grupos de cuenta</span>${S.cfg.groups.map(g => `<input class="g-gap" data-gn="${esc(g.id)}" value="${esc(g.name)}" aria-label="Nombre del grupo">`).join('')}
      <button type="button" class="g-link" data-do="addg">+ Agregar grupo</button>
      <span class="g-l">Personas</span>${people().map(p => `<div class="g-person"><input data-pn="${esc(p.id)}" value="${esc(p.name)}" aria-label="Nombre"><select data-pg="${esc(p.id)}" aria-label="Grupo de ${esc(p.name)}">${S.cfg.groups.map(g => `<option value="${esc(g.id)}" ${g.id === p.g ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
        <label>Desde<input type="date" data-from="${esc(p.id)}" value="${esc(p.from)}"></label><label>Hasta<input type="date" data-to="${esc(p.id)}" value="${esc(p.to)}"></label><button type="button" class="g-link bad" data-delp="${esc(p.id)}">Quitar a ${esc(p.name)}</button></div>`).join('')}
      <button type="button" class="g-link" data-do="addp">+ Agregar persona</button>`)}
    ${det('rates', 'Tipo de cambio', `<p class="g-hint">Para los totales en euros y cuando la deuda queda en otra moneda. Cada gasto conserva el cambio del día en que se anotó.</p>${['CHF', 'USD'].map(c => `<label class="g-ownrow"><span>1 ${CUR_SYM[c]} en euros</span><input inputmode="decimal" data-rate="${c}" value="${isDec(S.cfg.rates[c])}"></label>`).join('')}`)}
    ${det('data', 'Borrar los datos de este teléfono', `<p class="g-hint">${connected() ? 'Los gastos que ya están en la planilla se vuelven a bajar.' : 'Sin planilla conectada, los gastos se pierden.'}</p><button type="button" class="g-btn bad wide" data-do="wipe">Borrar</button>`)}`;
}
async function doConnect(text, key){
  connecting = true; formErr = ''; typed = [text, key || '']; if(view === 'cfg') renderCfg();
  try { await connect(text, key); typed = ['', '']; toast('Conectado a Google Sheets'); } catch(e){ formErr = e.message; }
  connecting = false; render();
  return !formErr;
}

/* ---------- Pantalla ---------- */
const VIEWS = {new:renderNew, list:renderList, bal:renderBal, cfg:renderCfg};
function render(){
  renderMe(); if($('gMain').hidden) return;
  document.querySelectorAll('.g-tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  VIEWS[view]();
}
function show(v){ view = v; render(); window.scrollTo(0, 0); }

const DO = {
  names(){ allNames = true; renderMe(); },
  who(){ choosing = true; renderMe(); },
  sync(){ if(!connected()) return show('cfg'); if(!navigator.onLine) toast('Sin señal: se subirá solo cuando vuelva'); if(S.err && view !== 'cfg') show('cfg'); sync(); },
  save:saveExpense,
  cancel(){ F = blank(); keep(); show('list'); },
  photo(){ keep(); $('gFile').click(); },
  close(){ $('gDlg').close(); },
  wa(){ share(balanceText(), 'Copiado. Péguenlo en WhatsApp.'); },
  invite(){ share(`Para anotar los gastos del viaje, abre este enlace y elige tu nombre:\n\n${APP_URL}#/gastos?c=${encodeLink(S.sheet)}`, 'Enlace copiado. Péguenlo en WhatsApp.'); },
  off(){ if(confirm('¿Desconectar este teléfono de la planilla? Los gastos siguen guardados aquí.')){ disconnect(); render(); } },
  connect(){ doConnect($('gUrl').value, $('gKey').value); },
  addg(){ S.cfg.groups.push({id:'g' + uid(), name:'Grupo nuevo'}); touchCfg(); renderCfg(); },
  addp(){ S.cfg.people.push({id:'p' + uid(), name:'Persona nueva', g:S.cfg.groups[0].id, from:'', to:''}); touchCfg(); renderCfg(); },
  wipe(){
    const n = pendingCount();
    if(!confirm(`¿Borrar los gastos de este teléfono?${n ? ` Hay ${n} cambios o fotos que todavía no se suben y se perderían.` : ''}`)) return;
    reset(); F = blank(); keep(); show('new'); queueSync();
  }
};
// data-<nombre> de los botones → acción. Devuelve true si hay que volver a dibujar el formulario.
const TAP = {
  view:v => show(v),
  me:v => { S.me = v; if(!S.cfg.writers.includes(v)){ S.cfg.writers.push(v); touchCfg(); } choosing = allNames = false; if(!F.id) F.payer = v; save(); render(); },
  do:v => DO[v](),
  cat:v => { F.cat = v; return true; },
  cur:v => { if(F.dcur === F.cur) F.dcur = v; F.cur = v; return true; },
  dcur:v => { F.dcur = v; return true; },
  paywith:v => { Object.assign(F, payWith(v, F.cur)); return true; },
  pct:v => { F.pct = F.pct === +v ? 0 : +v; F.tip = ''; return true; },
  tmode:v => { F.tmode = v; return true; },
  payer:v => { F.payer = v; return true; },
  set:v => { setPeople(v === 'all' ? presentOn(F.date, TRIP_START) : []); return true; },
  fam:v => { const m = membersOf(v), on = m.every(p => F.people.includes(p)); setPeople(on ? F.people.filter(p => !m.includes(p)) : [...F.people, ...m]); return true; },
  person:v => { setPeople(F.people.includes(v) ? F.people.filter(p => p !== v) : [...F.people, v]); return true; },
  mode:v => { F.mode = v; return true; },
  by:v => { if(v === F.by) return false; const sh = draft().shares; F.by = v;   // conserva lo ya escrito al cambiar de persona a grupo
    F.own = Object.fromEntries((v === 'fam' ? ownKeys().map(g => [g, inGroup(g).reduce((a, p) => a + sh[p], 0)]) : Object.entries(sh)).filter(x => x[1]).map(([k, c]) => [k, centsInput(c)])); return true; },
  x:v => { F.xmode = v; return true; },
  unphoto:v => { F.photos = F.photos.filter(k => k !== v); if(!S.items[F.id]?.photos?.includes(v)) dropPhoto(v); return true; },
  photo:v => { openPhoto(v); },
  who:v => { who = v; renderList(); },
  open:openItem, edit:v => edit(v), copy:v => edit(v, true),
  del:v => { if(confirm(`¿Eliminar «${S.items[v].place}» para todos?`)){ if(F.id === v){ F = blank(); keep(); } remove(v); $('gDlg').close(); toast('Gasto eliminado'); renderList(); } },
  bal:v => { mode = v; sel = ''; renderBal(); },
  sel:v => { sel = v; renderBal(); },
  pay:v => markPaid(shown[v]),
  part:v => markPart(shown[v]),
  unpay:v => { if(confirm('¿Deshacer este pago? La deuda vuelve a aparecer.')){ remove(v); renderBal(); } },
  delp:v => {
    if(all().some(i => i.kind === 'pay' ? i.parts.some(x => x.includes(v)) : involves(i, v) || i.by === v)) return toast(`${pname(v)} tiene gastos anotados y no se puede quitar`);
    if(!confirm(`¿Quitar a ${pname(v)}?`)) return;
    S.cfg.people = people().filter(p => p.id !== v); S.cfg.writers = S.cfg.writers.filter(w => w !== v); F.people = F.people.filter(p => p !== v);
    if(F.payer === v) F.payer = S.me;
    touchCfg(); render();
  }
};

function onInput(e){
  const d = e.target.dataset;
  if(d.f === 'tip' && F.pct){ F.pct = 0; document.querySelectorAll('[data-pct]').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  if(d.f && d.f !== 'date'){ F[d.f] = e.target.value; keep(); renderSum(); }
  else if(d.own){ F.own[d.own] = e.target.value; keep(); renderSum(); }
  else if(e.target.id === 'gQ'){ q = e.target.value.trim(); renderItems(); }
}
function onChange(e){
  const t = e.target, d = t.dataset, v = t.value.trim();
  if(d.f === 'date'){ F.date = v || today(); if(F.auto) F.people = presentOn(F.date, TRIP_START); keep(); renderNew(); return; }
  if(t.id === 'gPaid'){ F.paid = t.checked; keep(); renderSum(); return; }
  if(t.id === 'gFile'){ addPhotos(t.files).finally(() => { t.value = ''; }); return; }
  if(d.gn){ if(v) S.cfg.groups.find(g => g.id === d.gn).name = v; }
  else if(d.pn){ if(v) person(d.pn).name = v; }
  else if(d.pg) person(d.pg).g = v;
  else if(d.from) person(d.from).from = v;
  else if(d.to) person(d.to).to = v;
  else if(d.rate){ const n = Number(v.replace(',', '.')); if(n > 0) S.cfg.rates[d.rate] = n; else toast('El cambio debe ser un número, por ejemplo 1,06'); }
  else return;
  touchCfg(); if(F.auto) F.people = presentOn(F.date, TRIP_START);
  renderCfg();
}

// Enlace de conexión: #/gastos?c=… Se quita de la dirección antes de que el router la lea.
function readLink(){
  if(!/^#\/gastos\?/.test(location.hash)) return;
  const link = location.hash;
  history.replaceState(null, '', location.pathname + location.search + '#/gastos');
  if(/[?&]c=/.test(link)) doConnect(link).then(ok => { if(!ok) show('cfg'); });
}

export function initGastos(){
  F = {...blank(), ...readJSON(DRAFT, {})};
  if(isEmpty() || (F.id && !S.items[F.id])) F = blank();
  const root = $('gastos');
  root.addEventListener('click', e => {
    if(e.target === $('gDlg')) return $('gDlg').close();
    const b = e.target.closest('button'); if(!b) return;
    const k = Object.keys(b.dataset).find(x => TAP[x]); if(!k) return;
    if(TAP[k](b.dataset[k]) === true){ keep(); renderNew(); }
  });
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  // «toggle» no burbujea: se escucha en la fase de captura
  root.addEventListener('toggle', e => {
    if(e.target.matches?.('.g-more')) F.more = e.target.open;
    const id = e.target.dataset?.det; if(id) opened[e.target.open ? 'add' : 'delete'](id);
  }, true);

  onLocalChange(queueSync);
  // «Hasta» de la Familia Fu y nombres corregidos, en teléfonos con datos de antes: se aplica ya en este teléfono, y se comparte
  // después de una sincronización correcta, para no pisar una configuración más nueva de la planilla
  const shareMigration = () => { if(S.toPending && connected() && !busy && S.last && !S.err){ delete S.toPending; touchCfg(); } };
  if(migrateTo()){ if(connected()) { S.toPending = 1; save(); } else touchCfg(); }
  renamePays();
  onSync(news => {
    if(migrateTo()){ S.toPending = 1; save(); }   // llegó de la planilla una configuración sin la fecha o con el nombre mal escrito
    if(!busy) renamePays();
    shareMigration();
    renderMe();
    // Con novedades se actualiza la pantalla, salvo donde se está escribiendo
    const typing = root.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName);
    if($('gMain').hidden || typing) return;
    if(view === 'cfg' || (news && view !== 'new')) render();
    else if(news && isEmpty()){ F = blank(); renderNew(); }
  });
  const visible = () => document.visibilityState === 'visible';
  addEventListener('online', sync); addEventListener('offline', renderMe);
  document.addEventListener('visibilitychange', () => { if(visible()){ sync(); if(view === 'new' && isEmpty() && F.date !== today()){ F = blank(); render(); } } });
  setInterval(() => { if(visible() && !root.closest('.page').hidden) sync(); }, 60000);
  addEventListener('hashchange', readLink);

  render(); readLink(); sync();
}
