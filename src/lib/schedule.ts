// Cálculo de horarios en la zona horaria de cada grupo.
// Se usa en la web (cuenta regresiva) y en el servidor (recordatorios por mail).
import type { Schedule } from './types';

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = domingo
}

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmtCache = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export function zonedParts(date: Date, tz: string): ZonedParts {
  const parts: Record<string, string> = {};
  for (const p of formatter(tz).formatToParts(date)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    weekday: WD[parts.weekday],
  };
}

/** Convierte una fecha/hora "de reloj" en la zona `tz` al instante UTC correspondiente. */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, tz: string): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess), tz);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    const diff = asUtc - target;
    if (diff === 0) break;
    guess -= diff;
  }
  return new Date(guess);
}

export function localDateStr(date: Date, tz: string): string {
  const p = zonedParts(date, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function parseTime(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number);
  return [h || 0, m || 0];
}

/** Todos los inicios de partido entre `from` y `to` (ordenados). */
export function occurrencesBetween(s: Schedule, from: Date, to: Date): Date[] {
  if (!s.days?.length) return [];
  const [h, m] = parseTime(s.time);
  const out: Date[] = [];
  // Recorremos días calendario en la zona del grupo, con un día de margen a cada lado.
  const start = zonedParts(new Date(from.getTime() - 86400000), s.timezone);
  let cursor = Date.UTC(start.year, start.month - 1, start.day);
  const end = to.getTime() + 86400000;
  while (cursor <= end) {
    const d = new Date(cursor);
    const weekday = d.getUTCDay();
    if (s.days.includes(weekday)) {
      const occ = zonedToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), h, m, s.timezone);
      if (occ >= from && occ <= to) out.push(occ);
    }
    cursor += 86400000;
  }
  return out;
}

/** Próximo inicio de partido (o el que está en juego ahora mismo). */
export function nextOccurrence(s: Schedule, now: Date = new Date()): Date | null {
  const from = new Date(now.getTime() - (s.durationMin || 60) * 60000);
  const list = occurrencesBetween(s, from, new Date(now.getTime() + 8 * 86400000));
  return list[0] ?? null;
}

/** Último partido que ya terminó (inicio + duración <= now). */
export function lastFinishedOccurrence(s: Schedule, now: Date = new Date()): Date | null {
  const dur = (s.durationMin || 60) * 60000;
  const list = occurrencesBetween(s, new Date(now.getTime() - 8 * 86400000), new Date(now.getTime() - dur));
  return list.length ? list[list.length - 1] : null;
}

export interface ReminderState {
  date: string;
  count: number;
}

/**
 * Decide si hay que mandarle a los admins el mail de "cargá el partido".
 * - 1er recordatorio: 1 h después de que terminó el partido.
 * - 2do recordatorio: 24 h después del primero, si todavía no se cargó.
 * - Pasadas 72 h no se insiste más.
 * Devuelve la fecha local del partido y el número de recordatorio, o null.
 */
export function reminderDue(
  s: Schedule,
  now: Date,
  state: ReminderState | undefined,
  hasMatchOnDate: (date: string) => boolean,
): { date: string; count: number } | null {
  const occ = lastFinishedOccurrence(s, now);
  if (!occ) return null;
  const end = occ.getTime() + (s.durationMin || 60) * 60000;
  const date = localDateStr(occ, s.timezone);
  const elapsed = now.getTime() - end;
  if (elapsed < 60 * 60000 || elapsed > 72 * 3600000) return null;
  if (hasMatchOnDate(date)) return null;
  const sent = state?.date === date ? state.count : 0;
  if (sent === 0) return { date, count: 1 };
  if (sent === 1 && elapsed >= 25 * 3600000) return { date, count: 2 };
  return null;
}

export const COMMON_TIMEZONES = [
  'America/Argentina/Buenos_Aires',
  'America/Montevideo',
  'America/Santiago',
  'America/Asuncion',
  'America/La_Paz',
  'America/Lima',
  'America/Bogota',
  'America/Caracas',
  'America/Mexico_City',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/Madrid',
  'Europe/London',
  'Europe/Rome',
  'Europe/Berlin',
  'Australia/Sydney',
];

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires';
  } catch {
    return 'America/Argentina/Buenos_Aires';
  }
}
