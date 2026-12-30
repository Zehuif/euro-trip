// Supermercados y compras por ciudad (página Comer, mapa de comida de cada día y guía en chino).
// Solo cadenas y lugares conocidos. Sin dirección inventada: el botón busca la cadena cerca del alojamiento en Google Maps.
//   stay: dirección del alojamiento (para la búsqueda)   list: [{n: nombre, q: búsqueda propia, ll: [lat, lng] solo si el lugar ya está ubicado en el sitio,
//   note: detalle, zh: nombre o detalle en chino, asia: comida asiática, st: tienda de estación}]
//   shop: dónde hacer compras {es, zh}
export const MARKETS = {
 madrid:{stay:'Calle de los Jardines 15, Madrid', stay2:'Hotel Moderno, Calle del Arenal 2, Madrid',
  list:[
   {n:'Mercadona', zh:'Mercadona：西班牙最大的连锁超市'},
   {n:'Carrefour Express', zh:'Carrefour Express：家乐福便利店'},
   {n:'Dia', zh:'Dia：平价超市'},
   {n:'Supermercado de El Corte Inglés (Callao y Preciados)', q:'El Corte Inglés Callao, Madrid', note:'Comida lista, fruta y productos gourmet para regalo.', zh:'英格列斯百货公司（Callao / Preciados）的超市'},
   {n:'Supermercados orientales de Usera', q:'supermercado oriental, Usera, Madrid', asia:1, note:'Barrio chino de Madrid: metro Usera (L6).', zh:'中国超市：Usera区（地铁6号线Usera站），马德里的唐人街'}],
  shop:{es:'Gran Vía, Preciados y El Corte Inglés de Callao y Sol (10 ene en la noche, 12 ene y 8–9 feb); El Rastro, dom 10 en la mañana. Rebajas desde el 7 de enero.',
   zh:'格兰大道、Preciados步行街、Callao和太阳门的英格列斯百货（1月10日晚上、1月12日、2月8–9日）；1月10日星期天上午逛跳蚤市场El Rastro。1月7日开始打折。'}},
 barcelona:{stay:'Hotel One Shot Aragó, Barcelona',
  list:[
   {n:'Mercadona', zh:'Mercadona：西班牙最大的连锁超市'},
   {n:'Bonpreu', zh:'Bonpreu：加泰罗尼亚本地超市'},
   {n:'Condis', zh:'Condis：社区小超市'},
   {n:'Carrefour Market', zh:'Carrefour Market：家乐福超市'},
   {n:'Mercado de La Boquería', q:'Mercat de la Boqueria, Barcelona', ll:[41.3817, 2.1716], note:'Para fruta (se pasa el mié 13).', zh:'波盖利亚市场：买水果（1月13日会经过）'},
   {n:'Tiendas de la estación de Sants', q:'supermercado estación Barcelona Sants', ll:[41.3790, 2.1400], st:1, note:'Para el almuerzo del tren del sáb 16.', zh:'桑茨火车站里的商店：买1月16日火车上的午饭'}],
  shop:{es:'Passeig de Gràcia y Portal de l\'Àngel; Zara, Mango y Desigual (marcas españolas, más baratas que en Chile).',
   zh:'格拉西亚大道和天使门大街（Portal de l\'Àngel）；Zara、Mango、Desigual是西班牙品牌，比智利便宜。'}},
 paris:{stay:'78 Rue Réaumur, Paris',
  list:[
   {n:'Monoprix', zh:'Monoprix：市中心最常见的超市'},
   {n:'Franprix', zh:'Franprix：社区小超市'},
   {n:'Carrefour City', zh:'Carrefour City：家乐福便利店'},
   {n:'Tang Frères', q:'Tang Frères, Paris 13', asia:1, note:'Barrio chino del distrito 13: metro Porte de Choisy u Olympiades. También hay en Belleville.', zh:'陈氏兄弟超市（Tang Frères）：13区唐人街，地铁Porte de Choisy或Olympiades站；美丽城（Belleville）也有'},
   {n:'Paris Store', q:'Paris Store, Paris 13', asia:1, note:'Supermercado asiático del distrito 13.', zh:'巴黎士多（Paris Store）：13区的亚洲超市'},
   {n:'Supermercados de la Gare de Lyon', q:'supermarché Gare de Lyon, Paris', ll:[48.8443, 2.3730], st:1, note:'Antes del tren del mié 20 a las 7:20.', zh:'里昂火车站里的超市：1月20日早上坐火车前买'}],
  shop:{es:'Galeries Lafayette y Printemps (lun 18, almuerzo); Le Marais (dom 17: muchas tiendas abren el domingo). Soldes desde mediados de enero.',
   zh:'老佛爷百货和春天百货（1月18日午饭时）；玛黑区（1月17日星期天很多店也开门）。1月中旬开始打折。'}},
 zurich:{stay:'Zürich HB',
  list:[
   {n:'Coop y Migros de Zürich HB (Shopville)', q:'Coop Zürich HB Shopville', ll:[47.3779, 8.5403], st:1, note:'Dentro de la estación, abiertos todos los días hasta tarde: para comprar antes de los trenes.', zh:'苏黎世火车站地下商场（Shopville）里的Coop和Migros：每天开到很晚，坐火车前买吃的'}],
  shop:{es:'Bahnhofstrasse (mié 20 y vie 22); chocolates en Sprüngli y Läderach.',
   zh:'班霍夫大街（1月20日和22日）；巧克力去Sprüngli和Läderach。'}},
 lucerna:{stay:'Bruchstrasse 35B, Luzern',
  list:[
   {n:'Migros y Coop de la estación de Lucerna', q:'Migros Bahnhof Luzern', ll:[47.0502, 8.3102], st:1, note:'Vie 22: aquí se compra el almuerzo del tren.', zh:'卢塞恩火车站里的Migros和Coop：1月22日在这里买火车上的午饭'},
   {n:'Coop del barrio', q:'Coop', zh:'住处附近的Coop'},
   {n:'Migros del barrio', q:'Migros', zh:'住处附近的Migros'}],
  shop:{es:'Relojes y recuerdos suizos en la zona de Schwanenplatz.',
   zh:'天鹅广场（Schwanenplatz）一带买瑞士手表和纪念品。'}},
 chur:{stay:'Central Hotel Post, Chur',
  list:[
   {n:'Coop y Migros cerca de la estación de Chur', q:'Coop Bahnhof Chur', ll:[46.8530, 9.5290], st:1, note:'La noche del vie 22: fruta, agua y pan para el Bernina Express del sábado.', zh:'库尔火车站附近的Coop和Migros：1月22日晚上买第二天伯连纳列车上吃的水果、水和面包'}],
  shop:{es:'', zh:''}},
 milan:{stay:'Canova Hotel, Milano',
  list:[
   {n:'Carrefour Express', zh:'Carrefour Express：家乐福便利店'},
   {n:'Esselunga', zh:'Esselunga：意大利大超市'},
   {n:'Conad', zh:'Conad：意大利连锁超市'},
   {n:'Via Paolo Sarpi (barrio chino)', q:'Via Paolo Sarpi, Milano', asia:1, note:'Tiendas y restaurantes chinos: metro Moscova o Monumentale.', zh:'米兰唐人街Paolo Sarpi街：地铁Moscova或Monumentale站'},
   {n:'Tiendas de Milano Centrale', q:'supermercato Milano Centrale', st:1, note:'Para el almuerzo del tren del lun 25 (verificar qué hay abierto).', zh:'米兰中央车站里的商店：1月25日火车上的午饭'}],
  shop:{es:'Dom 24, tarde libre (14:30): Galleria Vittorio Emanuele II, Corso Vittorio Emanuele y el Quadrilatero de la moda; Navigli a las 16:30. Saldi desde inicios de enero.',
   zh:'1月24日下午自由活动（14:30）：埃马努埃莱二世长廊、埃马努埃莱大街和时尚四边形；16:30去运河区。1月初开始打折。'}},
 venecia:{stay:'Leone Hotel, Cannaregio, Venezia',
  list:[
   {n:'Coop', zh:'Coop超市'},
   {n:'Despar', zh:'Despar超市'},
   {n:'Despar Teatro Italia', q:'Despar Teatro Italia, Venezia', note:'Supermercado dentro de un antiguo teatro, en la Strada Nova: vale la pena verlo.', zh:'Despar Teatro Italia：开在老剧院里的超市，在Strada Nova街上，值得进去看看'},
   {n:'Supermercados cerca de la estación Santa Lucia', q:'supermercato vicino stazione Santa Lucia, Venezia', ll:[45.4410, 12.3210], st:1, note:'Para el almuerzo del tren del mié 27 a Florencia.', zh:'圣露西亚火车站附近的超市：1月27日火车上的午饭'}],
  shop:{es:'Vidrio de Murano (mar 26; busquen el sello «Vetro Artistico Murano») y tiendas de Rialto.',
   zh:'穆拉诺玻璃（1月26日，认准“Vetro Artistico Murano”标志）和里亚托桥一带的商店。'}},
 florencia:{stay:'Via degli Avelli 6, Firenze',
  list:[
   {n:'Conad', zh:'Conad：意大利连锁超市'},
   {n:'Carrefour Express', zh:'Carrefour Express：家乐福便利店'},
   {n:'Mercado Central (planta baja)', q:'Mercato Centrale, Firenze', ll:[43.7766, 11.2532], note:'Fruta y verduras. Jue 28 en la noche: compren lo de Pisa y Lucca del viernes 29.', zh:'中央市场一楼：买水果和蔬菜；1月28日晚上买好第二天去比萨和卢卡吃的'}],
  shop:{es:'Cuero en el Mercado de San Lorenzo, junto al Mercado Central; joyerías del Ponte Vecchio. Saldi desde inicios de enero.',
   zh:'中央市场旁边的圣洛伦佐市场买皮具；老桥上的珠宝店。1月初开始打折。'}},
 roma:{stay:'Augusta Lucilla Palace, Roma',
  list:[
   {n:'Carrefour Express', zh:'Carrefour Express：家乐福便利店'},
   {n:'Conad', zh:'Conad：意大利连锁超市'},
   {n:'Pam', zh:'Pam：意大利连锁超市'},
   {n:'Barrio Esquilino (comida asiática)', q:'supermercato asiatico Piazza Vittorio, Roma', asia:1, note:'Cerca de Termini y de Piazza Vittorio, a pocos minutos del hotel.', zh:'埃斯奎利诺区的亚洲超市：在特米尼车站和维托里奥广场附近，离酒店几分钟'}],
  shop:{es:'Via del Corso y Via dei Condotti (sáb 30 o dom 31 en la tarde). Saldi desde inicios de enero.',
   zh:'科尔索大街和孔多提大街（1月30日或31日下午）。1月初开始打折。'}},
 atenas:{stay:'Mitropoleos 76, Athina',
  list:[
   {n:'Sklavenitis', zh:'Sklavenitis：希腊大超市'},
   {n:'AB Vasilopoulos', zh:'AB Vasilopoulos：希腊连锁超市'},
   {n:'My Market', zh:'My Market：希腊连锁超市'},
   {n:'Mercado Central de Varvakios', q:'Varvakios Agora, Athina', ll:[37.9807, 23.7268], note:'Fruta y verduras (almuerzo ahí el vie 5).', zh:'中央市场（Varvakios）：买水果和蔬菜（2月5日在这里吃午饭）'}],
  shop:{es:'Calle Ermou y el mercado de pulgas de Monastiraki.',
   zh:'埃尔穆街（Ermou）和莫纳斯提拉基跳蚤市场。'}},
 lisboa:{stay:'Rua das Farinhas 25, Lisboa',
  list:[
   {n:'Pingo Doce', zh:'Pingo Doce：葡萄牙连锁超市'},
   {n:'Continente', zh:'Continente：葡萄牙大超市'},
   {n:'Minipreço', zh:'Minipreço：平价超市'},
   {n:'Martim Moniz', q:'Martim Moniz, Lisboa', ll:[38.7157, -9.1364], asia:1, note:'A pasos del departamento: tiendas y restaurantes chinos e indios.', zh:'马蒂姆·莫尼兹广场：离住处几步路，有很多中国和印度的商店和餐馆'}],
  shop:{es:'Rua Augusta, Chiado y A Vida Portuguesa (productos portugueses para regalo).',
   zh:'奥古斯塔街、希亚多区和A Vida Portuguesa（葡萄牙特产，适合送礼）。'}}
};
MARKETS.madrid2 = MARKETS.madrid;

// Almuerzo en el tren: tienda de la estación de salida, primera opción
export const TRAIN_MARKET = {
 '2027-01-16':['barcelona', 'Tiendas de la estación de Sants'],
 '2027-01-22':['lucerna', 'Migros y Coop de la estación de Lucerna'],
 '2027-01-25':['milan', 'Tiendas de Milano Centrale'],
 '2027-01-27':['venecia', 'Supermercados cerca de la estación Santa Lucia']
};

// Búsqueda en Google Maps: la propia del lugar, o la cadena cerca del alojamiento
export const marketURL = (m, city) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.q && !/^(Coop|Migros)$/.test(m.q) ? m.q : `${m.q || m.n} cerca de ${MARKETS[city].stay}`);
export const marketBtn = m => m.ll || m.q && !/^(Coop|Migros)$/.test(m.q) ? 'Ver en Google Maps' : 'Buscar el más cercano en Google Maps';

export const RICE_VEG_TIP = 'Arroz y verduras: compren espinacas, brócoli o ensalada lista y fruta en el supermercado para el hotel; para arroz, restaurantes chinos o la comida lista de los supermercados asiáticos.';
