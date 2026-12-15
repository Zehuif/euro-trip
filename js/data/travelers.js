// Viajeros y grupos de cuenta de la página Gastos (valores iniciales; después se ajustan en la misma página, en «Ajustes»).
// people: [nombre, grupo, desde?]  desde: primer día en el viaje (antes de esa fecha no se le incluye en «Todos»).
import { RATES } from './bookings.js';

export const GROUPS = [['fu', 'Familia Fu'], ['luo', 'Familia Luo'], ['jing', 'Jing'], ['cui', 'Cui']];
export const PEOPLE = [['Fu', 'fu'], ['YanRong', 'fu'], ['Zehui', 'fu'], ['BaoTian', 'luo'], ['Jianqiu', 'luo'], ['Jing', 'jing'], ['Cui', 'cui', '2027-01-17']];
// Quiénes anotan: aparecen al elegir «¿Quién está anotando?»
export const WRITERS = ['jing', 'zehui', 'cui'];
export const TRIP_START = '2027-01-09';
// Euros por 1 unidad de cada moneda
export const EUR_PER = {EUR:1, CHF:1.06, USD:Math.round(1e4 / RATES.USD) / 1e4};
