// Planilla de gastos del viaje: recibe los gastos desde la app y guarda las fotos de boletas en Google Drive.
// Instalación paso a paso en google-sheets/INSTRUCCIONES.md. Este archivo se pega completo en Apps Script.
//
// Hojas que se crean solas:
//   Gastos, Pagos, Saldos  para leer; se vuelven a escribir con cada cambio (no editarlas a mano)
//   _datos, _fotos         ocultas; son el registro real. No borrarlas.

const CARPETA = 'Boletas viaje Europa 2027';
const CATEGORIAS = {rest:'Comida', super:'Súper', trans:'Transporte', entr:'Entradas', aloj:'Alojamiento', otro:'Otro'};
const REPARTO = {eq:'Igual por persona', fam:'Igual por grupo', each:'Cada uno lo suyo'};

// ---------- Instalación ----------
// Ejecutar una vez desde el editor. Se puede repetir sin perder datos: conserva la clave, las hojas y la carpeta.
function instalar(){
  const props = PropertiesService.getScriptProperties();
  if(!props.getProperty('clave')) props.setProperty('clave', Utilities.getUuid().replace(/-/g, ''));
  carpeta_();
  hoja_('_datos', ['id', 'modificado', 'orden', 'contenido'], true);
  hoja_('_fotos', ['foto', 'archivo', 'enlace'], true);
  escribirHojas_(leerDatos_());
  verClave();
}
function verClave(){
  Logger.log('CLAVE PARA LA APP: ' + PropertiesService.getScriptProperties().getProperty('clave'));
}

// ---------- Entrada desde la app ----------
function doPost(e){
  const lock = LockService.getScriptLock();
  try {
    const req = JSON.parse(e.postData.contents);
    const clave = PropertiesService.getScriptProperties().getProperty('clave');
    if(!clave) return json_({ok:false, error:'falta ejecutar la función «instalar» en Apps Script'});
    if(req.key !== clave) return json_({ok:false, error:'la clave no es correcta'});
    if(req.action === 'ping') return json_({ok:true});
    if(req.action === 'photo-get') return json_(leerFoto_(req));
    if(req.action === 'photo') return json_(guardarFoto_(req, lock));
    lock.waitLock(30000);   // de a un teléfono a la vez
    const out = sincronizar_(req);
    SpreadsheetApp.flush();
    return json_(out);
  } catch(err){
    return json_({ok:false, error:String(err && err.message || err)});
  } finally { lock.releaseLock(); }
}
function doGet(){ return ContentService.createTextOutput('La planilla de gastos está funcionando. Usen esta dirección en la app.'); }
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- Datos ----------
function leerDatos_(){
  const h = hoja_('_datos', ['id', 'modificado', 'orden', 'contenido'], true), n = h.getLastRow() - 1, D = {};
  if(n > 0) h.getRange(2, 1, n, 4).getValues().forEach((r, i) => { D[r[0]] = {fila:i + 2, at:Number(r[1]), seq:Number(r[2]), val:JSON.parse(r[3])}; });
  return D;
}
// Guarda lo recibido si es más nuevo que lo que hay, y devuelve lo que ese teléfono todavía no tiene
function sincronizar_(req){
  const h = hoja_('_datos', ['id', 'modificado', 'orden', 'contenido'], true), D = leerDatos_();
  let seq = Object.keys(D).reduce((m, k) => Math.max(m, D[k].seq), 0), fila = h.getLastRow(), cambios = 0;
  const recibidos = {};
  const guardar = (id, val) => {
    if(D[id] && D[id].at >= val.at) return;
    const d = D[id] = {fila:D[id] ? D[id].fila : ++fila, at:val.at, seq:++seq, val:val};
    h.getRange(d.fila, 1, 1, 4).setValues([[id, val.at, d.seq, JSON.stringify(val)]]); cambios++;
  };
  (req.items || []).forEach(it => {
    if(!it || !/^[a-z0-9]{6,40}$/.test(it.id) || !(it.at > 0)) return;
    recibidos[it.id] = it.at; guardar(it.id, it);
  });
  if(req.cfg && (req.cfg.at > 0 || !D._cfg)) guardar('_cfg', req.cfg);
  if(cambios) escribirHojas_(D);
  const since = Number(req.since) || 0;
  return {ok:true, seq:seq, cfg:D._cfg && D._cfg.val,
    items:Object.keys(D).filter(k => k !== '_cfg' && D[k].seq > since && recibidos[k] !== D[k].at).map(k => D[k].val)};
}

// ---------- Fotos en Drive ----------
// La carpeta es privada de quien instaló esto; la app muestra las fotos a través de este script.
function carpeta_(){
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('carpeta');
  if(id) try { const c = DriveApp.getFolderById(id); if(!c.isTrashed()) return c; } catch(e){}
  const c = DriveApp.createFolder(CARPETA); props.setProperty('carpeta', c.getId()); return c;
}
function fotos_(){
  const h = hoja_('_fotos', ['foto', 'archivo', 'enlace'], true), n = h.getLastRow() - 1, F = {};
  if(n > 0) h.getRange(2, 1, n, 3).getValues().forEach(r => { F[r[0]] = {id:r[1], url:r[2]}; });
  return F;
}
function guardarFoto_(req, lock){
  if(!/^[a-z0-9]{6,40}$/.test(req.photo)) throw new Error('foto inválida');
  lock.waitLock(30000);
  if(!fotos_()[req.photo]){   // si la foto ya había llegado, no se duplica
    const blob = Utilities.newBlob(Utilities.base64Decode(req.data), 'image/jpeg', String(req.name || 'Boleta').slice(0, 120) + '.jpg');
    const f = carpeta_().createFile(blob), h = hoja_('_fotos', ['foto', 'archivo', 'enlace'], true);
    h.getRange(h.getLastRow() + 1, 1, 1, 3).setValues([[req.photo, f.getId(), f.getUrl()]]);
    escribirHojas_(leerDatos_());
    SpreadsheetApp.flush();
  }
  return {ok:true};
}
function leerFoto_(req){
  const f = fotos_()[req.photo];
  if(!f) return {ok:false, error:'la foto todavía no se sube desde el teléfono que la tomó'};
  return {ok:true, data:Utilities.base64Encode(DriveApp.getFileById(f.id).getBlob().getBytes())};
}

// ---------- Hojas para leer ----------
function hoja_(nombre, titulos, oculta){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(nombre);
  if(!h){
    h = ss.insertSheet(nombre);
    if(oculta){
      h.getRange('A:A').setNumberFormat('@');   // los códigos son texto, nunca números
      h.getRange(1, 1, 1, titulos.length).setValues([titulos]);
      h.hideSheet();
    }
  }
  return h;
}
// Texto escrito por personas: si empieza como fórmula, se guarda como texto
function txt_(s){ s = String(s == null ? '' : s); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function fecha_(s){ const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); }

function pintar_(nombre, filas, fechas, montos){
  const h = hoja_(nombre), w = filas[0].length;
  h.clear();
  h.getRange(1, 1, filas.length, w).setValues(filas);
  h.getRange(1, 1, 1, w).setFontWeight('bold').setBackground('#2C4FC9').setFontColor('#FFFFFF');
  h.setFrozenRows(1);
  if(filas.length > 1){
    (fechas || []).forEach(c => h.getRange(2, c, filas.length - 1, 1).setNumberFormat('dd/mm/yyyy'));
    (montos || []).forEach(c => h.getRange(2, c[0], filas.length - 1, c[1]).setNumberFormat('#,##0.00'));
  }
}

function escribirHojas_(D){
  const cfg = D._cfg && D._cfg.val; if(!cfg) return;
  const P = cfg.people, nombre = id => { const p = P.find(x => x.id === id); return p ? p.name : '¿?'; };
  const grupo = id => { const g = cfg.groups.find(x => x.id === id); return g ? g.name : '¿?'; };
  const items = Object.keys(D).filter(k => k !== '_cfg').map(k => D[k].val).filter(i => !i.del);
  const porFecha = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created;
  const gastos = items.filter(i => i.kind !== 'pay').sort(porFecha), pagos = items.filter(i => i.kind === 'pay').sort(porFecha), F = fotos_();

  pintar_('Gastos', [['Fecha', 'Anotó', 'Lugar', 'Categoría', 'Pagó', 'Total', 'Moneda', 'Propina incluida', 'Forma de pago', 'Cobro tarjeta US$', 'Cambio a US$', 'Total en € aprox.', 'Reparto', 'Deuda en'].concat(P.map(p => txt_(p.name)), ['Estado', 'Corregido por', 'Nota', 'Foto'])]
    .concat(gastos.map(i => [fecha_(i.date), txt_(nombre(i.by)), txt_(i.place), CATEGORIAS[i.cat] || 'Otro', txt_(nombre(i.payer)), i.total / 100, i.cur, i.tip ? i.tip / 100 : '', i.pay === 'card' ? 'Tarjeta' : i.pay === 'cash' ? 'Efectivo' : '', i.usd ? i.usd / 100 : '', i.usd ? Math.round(i.usd / i.total * 1e4) / 1e4 : '', i.calc.eur / 100, REPARTO[i.mode], i.dcur]
      .concat(P.map(p => i.calc.sh[p.id] ? i.calc.sh[p.id] / 100 : ''),
        [i.paid ? 'Ya saldado' : '', i.ed ? txt_(nombre(i.ed.by)) : '', txt_(i.note), (i.photos || []).map(k => F[k] ? F[k].url : 'pendiente de subir').join('\n')]))),
    [1], [[6, 1], [8, 1], [10, 1], [12, 1], [15, Math.max(P.length, 1)]]);

  pintar_('Pagos', [['Fecha', 'De', 'A', 'Monto', 'Moneda', 'Registró', 'Pago parcial de']]
    .concat(pagos.map(i => [fecha_(i.date), txt_(i.fromName), txt_(i.toName), i.amt / 100, i.cur, txt_(nombre(i.by)), i.partial ? i.total / 100 : ''])), [1], [[4, 1], [7, 1]]);

  // Saldo por persona y moneda: lo que pagó por todos, menos su parte, más lo que ya transfirió
  const B = {}, b = (id, cur) => (B[cur] = B[cur] || {})[id] = (B[cur] || {})[id] || {pago:0, parte:0, transf:0};
  gastos.filter(i => !i.paid).forEach(i => Object.keys(i.calc.sh).forEach(p => { b(p, i.dcur).parte += i.calc.sh[p]; b(i.payer, i.dcur).pago += i.calc.sh[p]; }));
  pagos.forEach(i => i.parts.forEach(x => { b(x[0], i.cur).transf += x[2]; b(x[1], i.cur).transf -= x[2]; }));
  const filas = [['Quién', 'Tipo', 'Moneda', 'Pagó', 'Su parte', 'Pagos entre nosotros', 'Saldo', '']];
  const fila = (n, tipo, cur, l) => {
    const s = k => l.reduce((a, x) => a + (x ? x[k] : 0), 0) / 100, saldo = Math.round((s('pago') - s('parte') + s('transf')) * 100) / 100;
    filas.push([txt_(n), tipo, cur, s('pago'), s('parte'), s('transf'), saldo, saldo > 0 ? 'le deben' : saldo < 0 ? 'debe' : 'al día']);
  };
  Object.keys(B).forEach(cur => {
    cfg.groups.forEach(g => { const m = P.filter(p => p.g === g.id); if(m.length) fila(grupo(g.id), 'Grupo', cur, m.map(p => B[cur][p.id])); });
    P.forEach(p => fila(p.name, 'Persona', cur, [B[cur][p.id]]));
  });
  pintar_('Saldos', filas, [], [[4, 4]]);
}
