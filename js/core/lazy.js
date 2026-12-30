// Páginas que se cargan recién cuando se abren (import() dinámico): su HTML ya está en el sitio (pages/<id>/<id>.html),
// pero su JavaScript y su contenido se piden y se arman la primera vez que se muestran. Así la primera carga pide menos archivos.
const LAZY = {
  transporte: () => import('../../pages/transporte/transporte.js').then(m => (m.initTransporte(), m)),
  guia:       () => import('../../pages/guia/guia.js').then(m => (m.initGuia(), m)),
  reservas:   () => import('../../pages/reservas/reservas.js').then(m => (m.initReservas(), m)),
  pases:      () => import('../../pages/pases/pases.js').then(m => (m.initPases(), m))
};
const loading = {};

// Archivos de estas páginas que no carga la primera pantalla: se guardan por detrás para que funcionen sin internet
// aunque nunca se hayan abierto con señal (js/features/offline.js)
export const LAZY_FILES = ['pages/transporte/transporte.js', 'pages/guia/guia.js', 'pages/reservas/reservas.js', 'pages/pases/pases.js', 'js/data/passes.js'];

// Carga e inicia la página una sola vez (si no es diferida, no hace nada)
export function loadPage(id){
  if(!LAZY[id]) return Promise.resolve(null);
  return loading[id] || (loading[id] = LAZY[id]().catch(err => { console.error(err); delete loading[id]; return null; }));
}
export const loadAllPages = () => Promise.all(Object.keys(LAZY).map(loadPage));

// Enlaces «Transporte en <ciudad>» y «Tips de <ciudad>» cuando su página aún no se cargó: se carga y se abre esa ciudad
export function initLazyLinks(){
  document.addEventListener('click', e => {
    const tr = e.target.closest('a[data-tr]');
    if(tr && !loading.transporte){ const k = tr.dataset.tr; loadPage('transporte').then(m => m && m.showTransit(k)); }
    const tp = e.target.closest('a.eat[data-tip]');
    if(tp && !loading.guia){ const k = tp.dataset.tip; loadPage('guia').then(m => m && m.showTips(k)); }
  }, true);
}
