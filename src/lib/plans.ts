import type { Group } from './types';

/**
 * Modelo de suscripción por grupo:
 * - Mirar el grupo (tabla, historial, estadísticas) es gratis para siempre, para todos.
 * - Cargar partidos: gratis durante la prueba. La prueba dura un mes desde que se creó el grupo
 *   y garantiza al menos 4 partidos (si en el mes se cargaron menos, se puede seguir hasta llegar a 4).
 * - Después, para seguir cargando partidos, un admin suscribe al grupo (mensual o anual).
 */
export const TRIAL_DAYS = 30;
export const TRIAL_MATCHES = 4;
const DAY = 86400000;

export type Period = 'month' | 'year';
export type Currency = 'ARS' | 'USD';

export const PRICES: Record<Period, Record<Currency, { amount: number; label: string }>> = {
  month: { ARS: { amount: 2990, label: '$2.990' }, USD: { amount: 2.99, label: 'USD 2,99' } },
  year: { ARS: { amount: 24990, label: '$24.990' }, USD: { amount: 24.99, label: 'USD 24,99' } },
};
export const PERIOD_DAYS: Record<Period, number> = { month: 31, year: 366 };
export const METHOD: Record<Currency, string> = { ARS: 'Mercado Pago', USD: 'Tarjeta' };

/** Grupo con suscripción vigente. */
export const isPro = (g: Pick<Group, 'plan'>, now = Date.now()) => g.plan?.tier === 'pro' && g.plan.until > now;

export interface PlanStatus {
  subscribed: boolean;
  /** Todavía dentro de la prueba gratis */
  inTrial: boolean;
  daysLeft: number;
  matchesLeft: number;
  /** Puede cargar un partido nuevo */
  canLoad: boolean;
  until?: number;
}

export function planStatus(g: Pick<Group, 'plan' | 'createdAt'>, matchesCount: number, now = Date.now()): PlanStatus {
  const subscribed = isPro(g, now);
  const daysLeft = Math.max(0, Math.ceil((g.createdAt + TRIAL_DAYS * DAY - now) / DAY));
  const matchesLeft = Math.max(0, TRIAL_MATCHES - matchesCount);
  const inTrial = !subscribed && (daysLeft > 0 || matchesLeft > 0);
  return { subscribed, inTrial, daysLeft, matchesLeft, canLoad: subscribed || inTrial, until: subscribed ? g.plan!.until : undefined };
}

/** Texto corto del estado de la prueba, para avisos. */
export function trialLabel(s: PlanStatus) {
  if (s.subscribed || !s.inTrial) return '';
  if (s.daysLeft > 0) return s.daysLeft === 1 ? 'Te queda 1 día de prueba gratis' : `Te quedan ${s.daysLeft} días de prueba gratis`;
  return s.matchesLeft === 1 ? 'Te queda 1 partido de prueba gratis' : `Te quedan ${s.matchesLeft} partidos de prueba gratis`;
}

export const INCLUDED = [
  'Cargar todos los partidos que quieran',
  'Sin publicidad para nadie del grupo',
  'Resumen del año para compartir',
  'Exportar el historial a Excel',
];

export const ALWAYS_FREE = [
  'Ver la tabla, el historial y las estadísticas',
  'Unirse al grupo y decir qué jugador sos',
  'Armar equipos parejos',
];
