import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function randomCode(len = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "YYYY-MM-DD" -> Date a mediodía UTC (evita corrimientos de zona). */
export const dateFromStr = (s: string) => new Date(`${s}T12:00:00Z`);

export function formatMatchDate(s: string, opts: { weekday?: boolean; year?: boolean } = {}) {
  const d = dateFromStr(s);
  const base = `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
  const wd = opts.weekday ? `${DAYS[d.getUTCDay()]} ` : '';
  return `${wd}${base}${opts.year ? ` de ${d.getUTCFullYear()}` : ''}`;
}

export const monthName = (monthKey: string) => MONTHS[Number(monthKey.slice(5, 7)) - 1];
export const shortMonth = (s: string) => MONTHS[dateFromStr(s).getUTCMonth()].slice(0, 3).toUpperCase();
export const weekdayName = (s: string) => DAYS[dateFromStr(s).getUTCDay()];

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function errorMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED') || msg.includes('insufficient permissions'))
    return 'No tenés permiso para hacer esto.';
  if (msg.includes('popup-closed-by-user')) return 'Cerraste la ventana de inicio de sesión.';
  return msg.replace(/^Firebase: /, '');
}
