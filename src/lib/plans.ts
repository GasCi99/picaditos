import type { Group } from './types';

export const isPro = (g: Pick<Group, 'plan'>, now = Date.now()) => g.plan?.tier === 'pro' && g.plan.until > now;

/** Precio del pase Pro por grupo, por año. */
export const PRO_PRICES = {
  ARS: { amount: 8000, label: '$8.000', method: 'Mercado Pago' },
  USD: { amount: 9.99, label: 'USD 9,99', method: 'Tarjeta' },
} as const;

export const PRO_FEATURES = [
  { title: 'Sin publicidad', text: 'Para todo el grupo: nadie ve anuncios.' },
  { title: 'Resumen del año', text: 'Campeón, goleador, figura, dupla del año y la tarjeta de cada jugador para compartir.' },
  { title: 'Exportar historial', text: 'Todos los partidos en una planilla (Excel / Google Sheets).' },
  { title: 'Insignia Pro', text: 'El grupo aparece con su insignia y apoyás que Picaditos siga siendo gratis.' },
];

export const FREE_FEATURES = [
  'Tabla, historial y jugadores',
  'Cargar partidos (también pegando el texto)',
  'Votación de la figura por mail',
  'Recordatorio a los admins',
  'Estadísticas cruzadas y récords',
  'Armador de equipos parejos',
  'Fotos de los jugadores',
];
