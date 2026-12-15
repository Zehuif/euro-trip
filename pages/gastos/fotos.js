// Fotos de boletas: se achican en el teléfono y quedan en IndexedDB hasta subirlas a Google Drive (sincro.js).
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('eu27-gastos-fotos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(mode, fn){
  const db = await open();
  try {
    return await new Promise((ok, no) => {
      const t = db.transaction('f', mode), r = fn(t.objectStore('f'));
      t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
    });
  } finally { db.close(); }
}
export const getPhoto = key => tx('readonly', s => s.get(key)).catch(() => null);
export const putPhoto = (key, dataURL) => tx('readwrite', s => s.put(dataURL, key));
export const dropPhoto = key => tx('readwrite', s => s.delete(key)).catch(() => {});

// Máximo 1600 px por lado en JPEG: la boleta se lee bien y pesa unos 200–400 KB
export async function shrink(file){
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .75);
  } finally { URL.revokeObjectURL(url); }
}
