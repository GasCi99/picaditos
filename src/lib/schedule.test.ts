import { describe, expect, it } from 'vitest';
import { localDateStr, nextOccurrence, reminderDue, zonedToUtc } from './schedule';
import type { Schedule } from './types';

const BA = 'America/Argentina/Buenos_Aires'; // UTC-3 sin horario de verano
const tuesday23: Schedule = { days: [2], time: '23:00', timezone: BA, durationMin: 60 };

describe('zonas horarias', () => {
  it('convierte hora local a UTC', () => {
    expect(zonedToUtc(2026, 12, 1, 23, 0, BA).toISOString()).toBe('2026-12-02T02:00:00.000Z');
  });
  it('respeta horario de verano (Madrid)', () => {
    expect(zonedToUtc(2026, 7, 1, 20, 0, 'Europe/Madrid').toISOString()).toBe('2026-07-01T18:00:00.000Z');
    expect(zonedToUtc(2026, 1, 1, 20, 0, 'Europe/Madrid').toISOString()).toBe('2026-01-01T19:00:00.000Z');
  });
  it('fecha local', () => {
    expect(localDateStr(new Date('2026-12-02T02:30:00Z'), BA)).toBe('2026-12-01');
  });
});

describe('próximo partido', () => {
  it('el martes siguiente a las 23 de Argentina', () => {
    // Domingo 29/11/2026 12:00 Argentina
    const now = new Date('2026-11-29T15:00:00Z');
    expect(nextOccurrence(tuesday23, now)?.toISOString()).toBe('2026-12-02T02:00:00.000Z');
  });
  it('mientras se juega sigue mostrando el partido actual', () => {
    const now = new Date('2026-12-02T02:30:00Z');
    expect(nextOccurrence(tuesday23, now)?.toISOString()).toBe('2026-12-02T02:00:00.000Z');
  });
  it('sin días configurados no hay próximo', () => {
    expect(nextOccurrence({ ...tuesday23, days: [] })).toBeNull();
  });
});

describe('recordatorios', () => {
  const none = () => false;
  it('no antes de 1h de terminado', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-02T03:30:00Z'), undefined, none)).toBeNull();
  });
  it('primer recordatorio 1h después de terminar', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-02T04:05:00Z'), undefined, none)).toEqual({ date: '2026-12-01', count: 1 });
  });
  it('no repite el mismo recordatorio', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-02T05:05:00Z'), { date: '2026-12-01', count: 1 }, none)).toBeNull();
  });
  it('segundo recordatorio al día siguiente', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-03T04:05:00Z'), { date: '2026-12-01', count: 1 }, none)).toEqual({ date: '2026-12-01', count: 2 });
  });
  it('si ya se cargó el partido no manda nada', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-02T04:05:00Z'), undefined, (d) => d === '2026-12-01')).toBeNull();
  });
  it('después de 72h se rinde', () => {
    expect(reminderDue(tuesday23, new Date('2026-12-05T04:05:00Z'), undefined, none)).toBeNull();
  });
});
