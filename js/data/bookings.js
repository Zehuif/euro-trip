// Reservas reales de trenes, vuelos, entradas y extras (el alojamiento está en js/data/lodging.js), y tipos de cambio.
// {st: etapa, date: fecha, what: qué es, amt: monto total, cur: moneda, ppl: personas, paid: pagado, cancel: cancelación gratis hasta, by: quién pagó,
//  lodging: true = es alojamiento (se suma al alojamiento del presupuesto), amt: null = monto por confirmar (no se suma),
//  cancelled: true = cancelado, con reembolso pendiente (no se suma), outside: true = vuelo desde o hacia Chile (va aparte del total de Europa)}

// Unidades de cada moneda por 1 euro. Actualícenlas cuando quieran: el presupuesto se recalcula solo.
export const RATES = {EUR:1, USD:1.12, CLP:1115};
export const RATES_DATE = 'mediados de octubre de 2026 (BCE: €1 = USD 1,12; €1 ≈ CLP 1.115)';

export const toEUR = (amt, cur) => amt / RATES[cur];

// Monto en su moneda original: USD 165, CLP 875.541, €901
export const money = (amt, cur) => (cur === 'EUR' ? '€' : cur + ' ')
  + amt.toLocaleString('es-CL', {maximumFractionDigits: cur === 'CLP' ? 0 : 2});

export const BOOKINGS = [
 {st:1, date:'10 ene', what:'Palacio Real, entrada de las 14:00', amt:121, cur:'USD', ppl:6, paid:true, by:'Zehui F.'},
 {st:1, date:'13 ene', what:'Tren Madrid Atocha → Barcelona Sants, 8:49 a 12:16', amt:165, cur:'USD', ppl:6, paid:true, by:'Zehui F.'},
 {st:1, date:'14 ene', what:'Sagrada Familia, entrada de las 9:00', amt:239, cur:'USD', ppl:6, paid:true, by:'Zehui F.'},
 {st:1, date:'15 ene', what:'Park Güell, Zona Monumental, entrada de las 9:30', amt:119, cur:'USD', ppl:6, paid:true, by:'Cui'},
 {st:1, date:'16 ene', what:'Tren Barcelona Sants → Paris Gare de Lyon, 9:20 a 16:19', amt:551, cur:'USD', ppl:6, paid:true, by:'Zehui F.'},
 {st:2, date:'16 ene', what:'Cui: noche en el NH Madrid Zurbano (calle de Zurbano 79–81)', amt:139.68, cur:'USD', ppl:1, paid:true, by:'Cui', lodging:true},
 {st:2, date:'17 ene', what:'Cui: vuelo Air Europa UX1029 Madrid → París Orly, 14:25 a 16:20', amt:71, cur:'USD', ppl:1, paid:true, by:'Cui'},
 {st:2, date:'18 ene', what:'Paris Museum Pass, 2 días (7 pases), con horarios en la Sainte-Chapelle, el Louvre, Versalles y Orsay', amt:656.02, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'20 ene', what:'Tren Paris Gare de Lyon → Zürich HB, 7:20 a 11:30', amt:228, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'20 ene', what:'Swiss Travel Pass 4 días, 2.ª clase (7 pases, 20 al 23 ene)', amt:2513.36, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'23 ene', what:'Bernina Express Chur → Tirano, 8:17 a 12:50 (reserva de asiento)', amt:338, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'23 ene', what:'Tren Tirano → Milán, 15:08 a 17:41 (reembolsable hasta el 20 ene)', amt:96, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'25 ene', what:'Tren Milán → Venecia, 11:34 a 14:03', amt:123, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'27 ene', what:'Tren Venecia → Florencia, 13:05 a 15:20', amt:172, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'29 ene', what:'Tren Florencia → Pisa, 7:53 a 9:04', amt:73, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'29 ene', what:'Tren Pisa → Lucca, 13:25 a 13:47', amt:30, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'29 ene', what:'Tren Lucca → Florencia, 18:31 a 19:52', amt:65, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'30 ene', what:'Tren Florencia → Roma, 9:28 a 11:04', amt:136, cur:'USD', ppl:7, paid:true, by:'Zehui F.'},
 {st:2, date:'28 ene', what:'Galería de la Academia, Florencia', amt:202, cur:'USD', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'31 ene', what:'Coliseo, Foro Romano y Palatino (24h), entrada de las 8:30', amt:126, cur:'EUR', ppl:7, paid:true, by:'Cui'},
 {st:2, date:'1 feb', what:'Museos Vaticanos y Capilla Sixtina, entrada de las 12:00', amt:182.12, cur:'USD', ppl:6, paid:true, by:'Cui'},
 {st:3, date:'2 feb', what:'Vuelo Aegean A3651 Roma Fiumicino (T1) → Atenas, 10:35 a 13:35, tarifa Flex', amt:406.01, cur:'USD', ppl:4, paid:true, by:'Cui'},
 {st:3, date:'4 feb', what:'Acrópolis de Atenas, entrada de las 8:00', amt:120, cur:'EUR', ppl:4, paid:true, by:'Cui'},
 {st:3, date:'5 feb', what:'Vuelo Sky Express GQ922 Atenas → Lisboa, 20:00 a 22:30', amt:351.82, cur:'USD', ppl:4, paid:true, by:'Cui'},
 {st:3, date:'6 feb', what:'Monasterio de los Jerónimos (claustro), entrada de las 9:30', amt:76.43, cur:'EUR', ppl:4, paid:true, by:'Cui'},
 {st:3, date:'8 feb', what:'Vuelo TAP TP1012 Lisboa → Madrid, 8:55 a 11:20', amt:186.94, cur:'USD', ppl:4, paid:true, by:'Cui'},
 {st:1, date:'8 ene', what:'Vuelo Chile → Madrid para 3 de los 6 de la etapa 1 (sale el 8, llega el 9 de enero)', amt:3945.56, cur:'USD', ppl:3, paid:true, by:'Cui', outside:true}
];
