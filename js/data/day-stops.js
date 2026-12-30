// Paradas de cada día para los mapas: salen de las actividades de js/data/days.js que tienen ubicación (at),
// numeradas en el mismo orden del «Recorrido del día». Una actividad con cl empieza un mapa nuevo (cambio de ciudad).
// Parada: [nombre, lat, lng, tipo?, número]  tipo: "h" = alojamiento, "t" = estación o aeropuerto.
// DEP: cómo llegar a la estación o aeropuerto de salida del día siguiente (aviso «Último día en…»; no se dibuja como mapa del día).
import { DAYS } from './days.js';

const DEP = {
 3:{c:'Madrid',dep:true,s:[['Alojamiento, calle de los Jardines 15',40.4190,-3.7006,'h'],['Estación Madrid Puerta de Atocha',40.4066,-3.6892,'t']]},
 6:{c:'Barcelona',dep:true,s:[['Hotel One Shot Aragó',41.3917,2.1639,'h'],['Estación Barcelona Sants',41.379,2.14,'t']]},
 10:{c:'París',dep:true,s:[['Alojamiento, Rue Réaumur 78',48.8665,2.3517,'h'],['Estación Gare de Lyon (tren 7:20)',48.8443,2.373,'t']]},
 12:{c:'Lucerna',dep:true,s:[['Alojamiento, Bruchstrasse 35B',47.0496,8.3007,'h'],['Estación de Lucerna',47.0502,8.3102,'t']]},
 13:{c:'Chur',dep:true,s:[['Central Hotel Post',46.8499,9.5324,'h'],['Estación de Chur',46.853,9.529,'t']]},
 15:{c:'Milán',dep:true,s:[['Canova Hotel',45.4826,9.2031,'h'],['Estación Milano Centrale (tren 11:34)',45.486,9.204,'t']]},
 17:{c:'Venecia',dep:true,s:[['Leone Hotel',45.4440,12.3252,'h'],['Estación Santa Lucia (tren 13:05)',45.441,12.321,'t']]},
 20:{c:'Florencia',dep:true,s:[['Alojamiento, Via degli Avelli 6',43.7746,11.2499,'h'],['Estación Santa Maria Novella (tren 9:28)',43.7765,11.248,'t']]},
 23:{c:'Roma',dep:true,s:[['Augusta Lucilla Palace',41.9001,12.4978,'h'],['Estación Termini',41.901,12.501,'t']]},
 29:{c:'Lisboa',m:'driving',dep:true,s:[['Alojamiento, Rua das Farinhas 25',38.7139,-9.1354,'h'],['Aeropuerto de Lisboa (vuelo 8:55)',38.7742,-9.1342,'t']]},
 31:{c:'Madrid',m:'driving',dep:true,s:[['Hotel Moderno',40.4170,-3.7049,'h'],['Aeropuerto de Barajas',40.4919,-3.5933,'t']]}
};

// Grupos de paradas de un día: [{c: ciudad o tramo, s: paradas}], más el de salida (dep: true) si corresponde
function clusters(d, i){
  const out = []; let cur = null, n = 0;
  d.items.forEach(it => {
    if(!it.at) return;
    if(!cur || it.cl){ cur = {c: it.cl || d.city, s: []}; out.push(cur); }
    cur.s.push([it.n, it.at[0], it.at[1], it.pt, ++n]);
  });
  if(DEP[i]) out.push(DEP[i]);
  return out;
}

export const DSTOPS = DAYS.map(clusters);
// Plan B de un día (por ejemplo, Toledo el 9 feb): sus propios grupos de paradas, sin el de salida
export const DSTOPS_B = DAYS.map(d => d.planB ? clusters({...d, items:d.planB.items}, -1) : null);
// Ruta paralela de Cui (d.cui): un solo mapa, en su color
export const DSTOPS_CUI = DAYS.map(d => d.cui ? clusters({...d, items:d.cui.items.map((it, j) => j ? {...it, cl:undefined} : {...it, cl:'Ruta de Cui'})}, -1) : null);

// Número de cada actividad en el mapa del día (null si no tiene ubicación)
export const stopNumbers = d => { let n = 0; return d.items.map(it => it.at ? ++n : null); };
