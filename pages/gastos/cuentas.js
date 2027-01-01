// Cálculos de Gastos, sin pantalla ni guardado: montos, reparto y deudas.
// Los montos van en centavos (enteros) para que las sumas cuadren siempre.

export const CUR = ['EUR', 'CHF', 'USD'];
export const CUR_NAME = {EUR:'euros', CHF:'francos', USD:'dólares'};
export const CUR_SYM = {EUR:'€', CHF:'CHF', USD:'US$'};
export const CATS = [['rest', 'Comida', '🍽️'], ['super', 'Súper', '🛒'], ['trans', 'Transporte', '🚇'], ['entr', 'Entradas', '🎟️'], ['aloj', 'Alojamiento', '🛏️'], ['otro', 'Otro', '🧾']];
export const catOf = id => CATS.find(c => c[0] === id) || CATS[CATS.length - 1];

const fmts = {};
export const fmt = (c, cur = 'EUR') => (fmts[cur] ||= new Intl.NumberFormat('es-ES', {style:'currency', currency:cur, currencyDisplay:'narrowSymbol'}))
  .format((c || 0) / 100).replace('$', 'US$');

// '12,50' '12.5' '1.234,56' '1.234' → centavos; NaN si no es un monto
export function toCents(v){
  const s = String(v ?? '').replace(/[\s€$]/g, '');
  if(!s) return 0;
  if(!/^[\d.,]*\d[\d.,]*$/.test(s)) return NaN;
  const m = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(s);
  return Number(m[1].replace(/[.,]/g, '') || 0) * 100 + Number((m[2] || '').padEnd(2, '0'));
}
export const centsInput = c => c ? (c % 100 ? (c / 100).toFixed(2).replace('.', ',') : String(c / 100)) : '';

const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

export function splitEq(total, ids){
  const base = Math.floor(total / ids.length), rem = total - base * ids.length;
  return Object.fromEntries(ids.map((id, i) => [id, base + (i < rem ? 1 : 0)]));
}
// En proporción a los pesos; los centavos que sobran van a los restos mayores
export function splitProp(total, w){
  const ids = Object.keys(w), all = sum(w);
  if(!all) return splitEq(total, ids);
  const parts = ids.map(id => { const x = total * w[id] / all; return [id, Math.floor(x), x % 1]; });
  let rem = total - parts.reduce((a, p) => a + p[1], 0);
  [...parts].sort((a, b) => b[2] - a[2]).forEach(p => { if(rem-- > 0) p[1]++; });
  return Object.fromEntries(parts.map(p => [p[0], p[1]]));
}

// Pago de una parte de una deuda: reparte «paid» entre sus partes [de, a, monto con signo] en proporción a cada una,
// con los centavos como splitProp; las partes en contra conservan su signo y la suma neta es justo «paid»
export function scaleParts(parts, paid){
  const net = parts.reduce((a, p) => a + p[2], 0);
  if(!net) return parts.map(p => [p[0], p[1], 0]);
  const raw = parts.map(p => paid * p[2] / net), out = raw.map(Math.trunc);
  let rem = paid - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [i, Math.abs(x - out[i])]).sort((a, b) => b[1] - a[1]);
  for(const [i] of order){ if(!rem) break; const s = Math.sign(rem); out[i] += s; rem -= s; }
  return parts.map((p, i) => [p[0], p[1], out[i]]).filter(p => p[2]);
}

// Lo que le toca a cada persona, en la moneda de la cuenta.
// mode: 'eq' = igual por persona · 'fam' = igual por grupo (y dentro de cada grupo, entre los que participan) · 'each' = cada uno lo suyo
// 'each': shares = consumo de cada uno; extra = lo que falta para el total (servicio, propina, platos compartidos)
// La propina (tip, incluida en total) se suma aparte: tmode 'prop' = según la parte de cada uno · 'eq' = igual para todos los que participan
export function sharesOf(it){
  if(!it.people.length) return {};
  if(!it.tip) return billShares(it);
  const bill = billShares({...it, total:it.total - it.tip}), tip = it.tmode === 'eq' ? splitEq(it.tip, it.people) : splitProp(it.tip, bill);
  return Object.fromEntries(it.people.map(p => [p, bill[p] + tip[p]]));
}
function billShares(it){
  if(it.mode === 'fam'){
    const g = {}; it.people.forEach(p => (g[it.fams[p]] ||= []).push(p));
    const part = splitEq(it.total, Object.keys(g));
    return Object.assign({}, ...Object.keys(g).map(k => splitEq(part[k], g[k])));
  }
  if(it.mode === 'each'){
    const own = Object.fromEntries(it.people.map(p => [p, it.shares[p] || 0]));
    if(!it.extra) return own;
    // El extra según consumo se reparte solo entre quienes consumieron algo
    const ex = it.xmode === 'eq' ? splitEq(it.extra, it.people) : splitProp(it.extra, own);
    return Object.fromEntries(it.people.map(p => [p, own[p] + ex[p]]));
  }
  return splitEq(it.total, it.people);
}

// Lo mismo, en la moneda en que queda la deuda. Con el cobro real de la tarjeta en US$, las partes suman justo ese cobro.
export function debtShares(it){
  const sh = sharesOf(it);
  if(it.dcur === it.cur) return sh;
  return splitProp(it.dcur === 'USD' && it.usd ? it.usd : Math.round(it.total * it.xr), sh);
}
// Pagado con tarjeta, pero todavía sin el cobro en US$: la deuda es aproximada hasta que lo anoten
export const needsUsd = it => it.pay === 'card' && it.cur !== 'USD' && it.dcur === 'USD' && !it.usd && !it.paid;
export const toEUR = it => Math.round(it.total * (it.rate || 1));

// Deudas entre dos partes, siempre hacia quien pagó la cuenta, compensadas solo entre esas dos partes y por moneda.
// keyOf(persona) = la persona misma, o su grupo. Los pagos (kind 'pay') descuentan.
// → [{from, to, cur, amt, det:[[gasto o pago, monto con signo]], parts:[[de, a, monto con signo]]}]
export function debts(items, keyOf){
  const D = {};
  const add = (f, t, cur, amt, it) => {
    const a = keyOf(f), b = keyOf(t); if(!amt || !a || !b || a === b) return;
    const flip = a > b, k = JSON.stringify(flip ? [b, a, cur] : [a, b, cur]), v = flip ? -amt : amt;
    const d = D[k] ||= {amt:0, det:new Map(), parts:{}};
    d.amt += v; d.det.set(it, (d.det.get(it) || 0) + v);
    const pk = JSON.stringify(flip ? [t, f] : [f, t]); d.parts[pk] = (d.parts[pk] || 0) + v;
  };
  items.forEach(it => {
    if(it.kind === 'pay'){ it.parts.forEach(([f, t, v]) => add(f, t, it.cur, -v, it)); return; }
    if(it.paid) return;
    const sh = debtShares(it); for(const p in sh) add(p, it.payer, it.dcur, sh[p], it);
  });
  return Object.entries(D).filter(([, d]) => d.amt).map(([k, d]) => {
    const [a, b, cur] = JSON.parse(k), s = Math.sign(d.amt);
    return {from:s > 0 ? a : b, to:s > 0 ? b : a, cur, amt:d.amt * s, det:[...d.det].map(([it, v]) => [it, v * s]).filter(x => x[1]),
      parts:Object.entries(d.parts).filter(x => x[1]).map(([pk, v]) => { const [x, y] = JSON.parse(pk); return s > 0 ? [x, y, v] : [y, x, -v]; })};
  }).sort((x, y) => CUR.indexOf(x.cur) - CUR.indexOf(y.cur) || y.amt - x.amt);
}

// Pagado y consumido por persona (o grupo), en euros aproximados
export function totals(items, keyOf){
  const T = {}, row = k => T[k] ||= {paid:0, used:0};
  items.filter(it => it.kind !== 'pay').forEach(it => {
    const e = splitProp(toEUR(it), sharesOf(it));
    for(const p in e) row(keyOf(p)).used += e[p];
    row(keyOf(it.payer)).paid += toEUR(it);
  });
  return T;
}
