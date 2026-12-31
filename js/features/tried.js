// Platos probados («Qué probar en…» de Comer y 美食 de la guía china). Queda en este navegador,
// en una clave propia, separada de los «✓ Hecho» del itinerario; entra en la exportación de «Más».
const KEY = 'europa27-probados';
const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch(e){ return {}; } };
const write = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch(e){} };

export const isTried = k => !!read()[k];
export const countTried = keys => { const o = read(); return keys.filter(k => o[k]).length; };
export function setTried(k, on){ const o = read(); if(on) o[k] = 1; else delete o[k]; write(o); }
export const allTried = () => read();
// Importación: suma los platos marcados en el archivo a los de este navegador
export function mergeTried(src){
  if(!src || typeof src !== 'object') return 0;
  const o = read(); let n = 0;
  for(const [k, v] of Object.entries(src)) if(v && !o[k]){ o[k] = 1; n++; }
  write(o); return n;
}
