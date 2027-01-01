// Datos de Gastos en este teléfono (localStorage). Funciona sin internet; sincro.js los sube y baja de Google Sheets.
// S.items: {id: gasto | pago (kind:'pay') | borrado (del:true)}  at = última modificación: entre dos versiones gana la más nueva.
import { GROUPS, PEOPLE, WRITERS, EUR_PER } from '../../js/data/travelers.js';
import { readJSON, writeJSON } from '../../js/lib/storage.js';

const KEY = 'eu27-gastos';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const seed = () => ({
  me:null, items:{}, queue:[], photoQueue:[], sheet:null, seq:0, last:0, err:'',
  cfg:{at:0, groups:GROUPS.map(([id, name]) => ({id, name})),
    people:PEOPLE.map(([name, g, from, to]) => ({id:name.toLowerCase(), name, g, from:from || '', to:to || ''})),
    writers:[...WRITERS], rates:{...EUR_PER}}
});
export let S = {...seed(), ...readJSON(KEY, {})};
export const save = () => writeJSON(KEY, S);
// Teléfonos con datos de antes: la Familia Fu vuelve a China el 2 de febrero (no se toca una fecha puesta a mano)
// y nombres mal escritos en «Ajustes» se corrigen (el nombre correcto es Chunghen)
const RENAME = {chunheng:'Chunghen'};
const fixName = n => RENAME[String(n || '').trim().toLowerCase()];
export function migrateTo(){
  let changed = false;
  if(!S.cfg.toSet){
    const P = Object.fromEntries(PEOPLE.map(([name, , , to]) => [name.toLowerCase(), to]));
    S.cfg.people.forEach(p => { if(!p.to && P[p.id]) p.to = P[p.id]; });
    S.cfg.toSet = 1; changed = true;
  }
  S.cfg.people.forEach(p => { const n = fixName(p.name); if(n){ p.name = n; changed = true; } });
  return changed;
}
// Los pagos guardan el nombre como texto: los ya registrados con el nombre mal escrito también se corrigen
export function renamePays(){
  Object.values(S.items).filter(i => i.kind === 'pay' && !i.del && (fixName(i.fromName) || fixName(i.toName)))
    .forEach(i => put({...i, fromName:fixName(i.fromName) || i.fromName, toName:fixName(i.toName) || i.toName}));
}
export function reset(){ const {me, sheet} = S; S = {...seed(), me, sheet}; save(); }
// Si la guía está abierta en otra pestaña, usa lo último que se guardó
addEventListener('storage', e => { if(e.key === KEY) S = {...seed(), ...readJSON(KEY, {})}; });

let onChange = () => {};
export const onLocalChange = fn => { onChange = fn; };

export function put(it){
  // Nunca queda con una hora anterior a la versión que reemplaza (por si este teléfono tiene el reloj atrasado)
  it.at = Math.max(Date.now(), (S.items[it.id]?.at || 0) + 1);
  S.items[it.id] = it;
  if(!S.queue.includes(it.id)) S.queue.push(it.id);
  save(); onChange();
}
export const remove = id => put({id, del:true, by:S.me});
export function touchCfg(){ S.cfg.at = Math.max(Date.now(), S.cfg.at + 1); save(); onChange(); }

export const all = () => Object.values(S.items).filter(i => !i.del);
export const expenses = () => all().filter(i => i.kind !== 'pay').sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
export const pays = () => all().filter(i => i.kind === 'pay').sort((a, b) => b.created - a.created);

export const people = () => S.cfg.people;
export const groups = () => S.cfg.groups.filter(g => people().some(p => p.g === g.id));
export const person = id => people().find(p => p.id === id);
export const pname = id => person(id)?.name || '¿?';
export const groupOf = id => person(id)?.g;
export const gname = id => S.cfg.groups.find(g => g.id === id)?.name || '¿?';
export const membersOf = g => people().filter(p => p.g === g).map(p => p.id);
// Quiénes están en el viaje en esa fecha. Antes de partir cuentan todos (compras anticipadas).
export const presentOn = (date, start) => people().filter(p => date < start || ((!p.from || date >= p.from) && (!p.to || date <= p.to))).map(p => p.id);
