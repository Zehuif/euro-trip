// Pases turísticos por ciudad, para la página Pases. Precios por adulto de 2026, aproximados: confirmen en el sitio oficial antes de comprar.
// opts: [etiqueta, precio, entradas gratis]  (entradas gratis: solo en pases que cubren las primeras N entradas y descuentan el resto)
// rest: parte del precio que se ahorra en las entradas que pasan del límite de gratis (0,5 = mitad de precio)
// items: lo que cubre el pase, con lo que costaría por separado.
//   n: lugar   p: precio por separado   day: día del itinerario ('' = idea nueva que no está en el itinerario)
//   on: viene marcado (por defecto, si está en el itinerario)   q: cantidad (viajes)   m: es una entrada (cuenta para el límite de gratis)
//   note: aclaración
// rec: nuestra recomendación con lo que está en el itinerario

export const PASSES = [
 {id:'madrid', city:'Madrid', when:'9 al 12 ene', st:1, ppl:6, cur:'€',
  name:'Paseo del Arte', url:'https://www.museodelprado.es',
  what:'Una entrada a cada uno de los tres grandes museos del Paseo del Prado, válida por un año.',
  opts:[['Tarjeta', 32.8]],
  items:[
   {n:'Museo del Prado', p:15, day:'11 ene', on:false, note:'En el itinerario entran gratis de 18 a 20 h.'},
   {n:'Museo Reina Sofía', p:12, day:'11 ene (opcional)', on:false, note:'Gratis lun y mié a sáb de 19 a 21 h.'},
   {n:'Museo Thyssen-Bornemisza', p:13, day:''}],
  no:'Transporte ni el Palacio Real.',
  rec:'No conviene: el Prado lo ven en el horario gratuito. Solo vale la pena si quieren los tres museos en horario pagado. Para moverse, el pase de 10 viajes (€7,30) basta.'},

 {id:'barcelona', city:'Barcelona', when:'13 al 15 ene', st:1, ppl:6, cur:'€',
  name:'Barcelona Card', url:'https://www.barcelonaturisme.com',
  what:'Transporte público ilimitado y entrada gratis a unos 25 museos. Comprándola en línea sale ~10% más barata.',
  opts:[['3 días', 59], ['4 días', 69]],
  items:[
   {n:'Metro y bus (~7 viajes con la T-casual)', p:1.3, q:7, day:'13–15 ene'},
   {n:'Casa Batlló o La Pedrera (€3 de descuento)', p:3, day:'14 ene'},
   {n:'Museu Picasso', p:15, day:'', m:true},
   {n:'Museu Nacional d\'Art de Catalunya (MNAC)', p:12, day:'', m:true},
   {n:'Fundació Joan Miró', p:15, day:'', m:true},
   {n:'CosmoCaixa', p:6, day:'', m:true}],
  no:'Sagrada Familia ni Park Güell (ni con descuento).',
  rec:'No conviene: lo que más cuesta en Barcelona (Sagrada Familia, Park Güell, casas de Gaudí) no está incluido. Con la T-casual de 10 viajes (€13) les alcanza para moverse.'},

 {id:'paris', city:'París', when:'16 al 19 ene', st:2, ppl:7, cur:'€',
  name:'Paris Museum Pass', url:'https://www.parismuseumpass.fr',
  what:'Entrada a más de 50 museos y monumentos durante 48, 96 o 144 horas desde la primera visita. El Louvre, Versalles, la Sainte-Chapelle y Orsay igual piden reservar horario (gratis con el pase).',
  opts:[['2 días', 85], ['4 días', 109], ['6 días', 139]], def:0,
  items:[
   {n:'Sainte-Chapelle', p:22, day:'18 ene', note:'Aquí se activa el pase, el lunes 18 a las 9:00: vale hasta el miércoles 20 a las 9:00.'},
   {n:'Museo del Louvre', p:32, day:'18 ene', note:'Precio para no europeos desde 2026.'},
   {n:'Terraza del Arco del Triunfo', p:22, day:'18 ene', note:'~€16–22. Con el pase no se reserva.'},
   {n:'Palacio de Versalles', p:32, day:'19 ene'},
   {n:'Museo de Orsay', p:16, day:'19 ene'},
   {n:'Panteón de París', p:13, day:'17 ene', on:false, note:'Va el domingo, fuera de las 48 horas del pase: se paga aparte.'},
   {n:'Conciergerie', p:13, day:'', note:'Al lado de la Sainte-Chapelle.'},
   {n:'Torres de Notre-Dame', p:16, day:'', note:'Cui las sube el lunes 18 con su pase.'},
   {n:'Museo de la Orangerie (Nenúfares de Monet)', p:12.5, day:'', note:'A pasos de las Tullerías.'},
   {n:'Museo Rodin', p:15, day:''}],
  no:'Torre Eiffel, crucero por el Sena ni transporte. Notre-Dame es gratis igual.',
  rec:'Ya está comprado: 7 pases de 2 días (~€85 por persona), que se activan el lunes 18 a las 9:00 en la Sainte-Chapelle. Cubren el lunes la Sainte-Chapelle (€22), el Louvre (€32) y el Arco del Triunfo (~€16–22), y el martes Versalles (€32) y Orsay (€16): ~€118–124 en entradas sueltas contra €85, un ahorro de ~€33–39 por persona. El Panteón (domingo, ~€13) se paga aparte porque queda fuera de las 48 horas. Aun con el pase, reserven horario gratis en la Sainte-Chapelle (lun 18, 9:00) y el Louvre (lun 18, 10:30) apenas tengan el pase.'},

 {id:'suiza', city:'Suiza', when:'20 al 23 ene', st:2, ppl:7, cur:'CHF',
  name:'Swiss Travel Pass 4 días', url:'https://www.sbb.ch',
  what:'Trenes, barcos, buses y tranvías de todo el país, el pasaje del Bernina Express, 50% de descuento en el Titlis y entrada a más de 500 museos. Precio 2026; 4 días calendario seguidos.',
  opts:[['Adulto, 2ª clase', 309], ['Joven menor de 25 años, 2ª clase', 218]],
  items:[
   {n:'Zürich HB → Kilchberg → Zürich → Lucerna', p:36, day:'20 ene'},
   {n:'Lucerna ⇄ Engelberg (tren al Titlis)', p:38, day:'21 ene'},
   {n:'Monte Titlis (50% de descuento)', p:51, day:'21 ene', note:'CHF 102 sin pase; con el pase se pagan CHF 51.'},
   {n:'Jardín de los Glaciares (Gletschergarten)', p:22, day:'21 ene'},
   {n:'Barco por el lago de Lucerna: crucero de una hora', p:30, day:'21 ene'},
   {n:'Monte Rigi: tren a Arth-Goldau, cremallera, bajada a Vitznau y barco a Lucerna', p:100, day:'22 ene'},
   {n:'Lucerna → Zúrich → Chur', p:55, day:'22 ene'},
   {n:'Bernina Express, Chur → Tirano (pasaje)', p:66, day:'23 ene', note:'La reserva de asiento se paga aparte (ya comprada).'},
   {n:'Museos, buses, tranvías y el funicular Polybahn en Zúrich y Lucerna', p:10, day:'20–22 ene'}],
  no:'Lindt Home of Chocolate (~CHF 15–17) ni la reserva del Bernina Express (comprada).',
  rec:'Ya está comprado: 7 pases de 4 días en 2.ª clase, válidos del 20 al 23 de enero. Lo que usamos vale ~CHF 455 por persona a precio suelto, ~CHF 395 con la tarjeta de medio precio y ~CHF 360 con el pase (que incluye el Titlis a CHF 51): ~CHF 95 de ahorro frente a pagar todo suelto. En los trenes regulares no hay reserva: siéntense en vagones de 2.ª clase y eviten los asientos marcados «reserviert» y los vagones «Ruhezone».'},

 {id:'venecia', city:'Venecia', when:'25 al 27 ene', st:2, ppl:7, cur:'€',
  name:'Pase de vaporetto ACTV', url:'https://www.veneziaunica.it',
  what:'Viajes ilimitados en vaporetto por la laguna y las islas, desde la primera validación: comprarlo no lo activa.',
  opts:[['24 h', 25], ['48 h', 35], ['72 h', 45]], def:1,
  items:[
   {n:'Vaporetto: Gran Canal, Murano, Burano, San Marcos y regresos al hotel', p:9.5, q:7, day:'25–27 ene', note:'Cada viaje sencillo cuesta €9,50.'},
   {n:'Isla de Torcello (desde Burano)', p:9.5, day:''},
   {n:'Lido de Venecia', p:9.5, day:''}],
  no:'Góndolas ni el bus al aeropuerto.',
  rec:'Conviene el de 48 h: cómprenlo al llegar en la parada Ferrovia (una tarjeta por persona) y actívenlo el 25 a las 15:00 en la línea 1; cubre hasta el miércoles 27 a las 15:00. Los ~7 viajes sueltos costarían €66,50.'},

 {id:'florencia', city:'Florencia', when:'27 al 29 ene', st:2, ppl:7, cur:'€',
  name:'Firenze Card', url:'https://www.firenzecard.it',
  what:'Entrada a más de 60 museos de Florencia durante 72 horas. Uffizi y Academia igual piden reservar horario.',
  opts:[['72 h', 85]],
  items:[
   {n:'Galería Uffizi', p:12, day:'28 ene', note:'Precio de temporada baja (nov–feb).'},
   {n:'Galería de la Academia', p:16, day:'28 ene'},
   {n:'Palacio Pitti y Jardín de Bóboli', p:16, day:''},
   {n:'Museo del Bargello', p:10, day:''},
   {n:'Capillas Mediceas', p:10, day:''},
   {n:'Palazzo Vecchio', p:12.5, day:''}],
  no:'El Duomo, su cúpula ni el campanario.',
  rec:'No conviene: en enero el Uffizi cuesta €12 y con la Academia suman €28 contra €85. Ni agregando cuatro museos más se paga.'},

 {id:'roma', city:'Roma', when:'30 ene al 1 feb', st:2, ppl:7, cur:'€', rest:0.3,
  name:'Roma Pass', url:'https://www.romapass.it',
  what:'Transporte ilimitado, la primera entrada gratis (las dos primeras con 72 h) y descuento en las siguientes.',
  opts:[['48 h', 38, 1], ['72 h', 62.9, 2]],
  items:[
   {n:'Coliseo, Foro Romano y Palatino', p:18, day:'31 ene', m:true, note:'Igual hay que reservar horario.'},
   {n:'Metro y bus (~4 viajes)', p:1.5, q:4, day:'30 ene–1 feb'},
   {n:'Castel Sant\'Angelo', p:15, day:'1 feb (opcional)', on:false, m:true},
   {n:'Galería Borghese', p:17, day:'', m:true},
   {n:'Museos Capitolinos', p:15, day:'', m:true}],
  no:'Museos Vaticanos ni Panteón.',
  rec:'No conviene: Roma se recorre a pie y el Vaticano no está incluido. Compren el Coliseo por separado (€18 + €2 en línea) y viajes sueltos de metro (€1,50).'},

 {id:'atenas', city:'Atenas', when:'2 al 5 feb', st:3, ppl:4, cur:'€',
  name:'Pase turístico de transporte 3 días', url:'https://www.stasy.gr',
  what:'Todo el transporte de Atenas por 3 días, con el metro de ida y vuelta al aeropuerto incluido.',
  opts:[['3 días', 20]],
  items:[
   {n:'Metro del aeropuerto al llegar', p:9, day:'2 feb', note:'La vuelta del viernes 5 (vuelo de las 20:00) cae fuera de las 72 horas del pase: se paga aparte igual.'},
   {n:'Viajes en la ciudad (Licabeto, bus a la terminal KTEL y Museo Arqueológico)', p:1.2, q:5, day:'2–5 feb', note:'Boleto suelto de 90 min.'}],
  no:'Entradas. La entrada combinada de €30 a los sitios arqueológicos se eliminó en abril de 2025, y el nuevo Athens Sites Pass (€100, 7 días) no conviene: los sitios del plan suman ~€70 (Acrópolis €30, Ágora Antigua €20 y Templo de Zeus €20). Compren cada entrada suelta en el sitio oficial (hh.gr; la Acrópolis ya está comprada).',
  rec:'No conviene ningún pase en Atenas. El de transporte de 3 días con aeropuerto (€20) vencería antes del vuelo del viernes a las 20:00: mejor boletos sueltos (90 min, €1,20) y caminar, porque desde Monastiraki casi todo queda a pie. Para el aeropuerto, el boleto de metro de ida y vuelta (€16).'},

 {id:'lisboa', city:'Lisboa', when:'6 y 7 feb', st:3, ppl:4, cur:'€',
  name:'Lisboa Card', url:'https://www.visitlisboa.com',
  what:'Transporte ilimitado (metro, tranvías, elevadores y trenes a Sintra y Cascais) y entrada gratis a los Jerónimos y otros museos.',
  opts:[['24 h', 31], ['48 h', 51], ['72 h', 62]], def:1,
  items:[
   {n:'Monasterio de los Jerónimos', p:18, day:'6 feb'},
   {n:'Transporte 2 días (pase Carris y metro de 24 h)', p:7.25, q:2, day:'6–7 feb', note:'Incluye tranvías 15 y 28 y el Elevador de Santa Justa.'},
   {n:'Torre de Belém', p:15, day:'6 feb (solo por fuera)', on:false, note:'Reabrió en mayo de 2026 con horario por tramos; el grupo la ve solo por fuera.'},
   {n:'Tren a Sintra, ida y vuelta', p:2.4, q:2, day:''},
   {n:'Museo Nacional del Azulejo', p:8, day:''},
   {n:'Museo Nacional de Carruajes', p:8, day:''}],
  no:'Castillo de San Jorge ni Pastéis de Belém.',
  rec:'No conviene: con los Jerónimos y el transporte suman ~€33 contra €51. Mejor el pase Carris y metro de 24 h (€7,25 al día) y la entrada de los Jerónimos aparte.'}
];
