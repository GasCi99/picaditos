import { describe, expect, it } from 'vitest';
import { computeTable, headToHead, leaders, monthAwards, previousMonthKey } from './stats';
import { DEFAULT_POINTS, type Match, type Player } from './types';

const P = (id: string): Player => ({ id, name: id.toUpperCase(), regular: true, createdAt: 0 });
const players = ['a', 'b', 'c', 'd'].map(P);
const M = (date: string, teamA: string[], teamB: string[], scoreA: number, scoreB: number, extra: Partial<Match> = {}): Match => ({
  id: date + scoreA + scoreB, date, teamA, teamB, scoreA, scoreB, goals: {}, motm: null, voteRequested: false, createdBy: 'x', createdAt: 0, ...extra,
});

describe('computeTable', () => {
  const matches = [
    M('2026-01-06', ['a', 'b'], ['c', 'd'], 3, 1, { goals: { a: 2, b: 1, c: 1 }, motm: 'a' }),
    M('2026-01-13', ['a', 'c'], ['b', 'd'], 2, 2, { goals: { c: 2, d: 2 } }),
    M('2026-01-20', ['a', 'd'], ['b', 'c'], 0, 1, { motm: 'c' }),
  ];
  const rows = computeTable(matches, players, DEFAULT_POINTS);
  const row = (id: string) => rows.find((r) => r.playerId === id)!;

  it('suma puntos 3/2/1 y goles', () => {
    expect(row('a')).toMatchObject({ pj: 3, pg: 1, pe: 1, pp: 1, points: 6, goals: 2, motm: 1 });
    expect(row('b')).toMatchObject({ pj: 3, pg: 2, pe: 1, pp: 0, points: 8, goals: 1 });
    expect(row('c')).toMatchObject({ pj: 3, pg: 1, pe: 1, pp: 1, points: 6, goals: 3, motm: 1 });
  });
  it('ordena por puntos, luego victorias, luego goles', () => {
    expect(rows.map((r) => r.playerId)).toEqual(['b', 'c', 'a', 'd']);
  });
  it('racha: más reciente primero', () => {
    expect(row('a').form).toEqual(['L', 'D', 'W']);
  });
  it('no cuenta dos veces a un jugador repetido en un partido', () => {
    const r = computeTable([M('2026-02-01', ['a', 'a'], ['b'], 1, 0)], players, DEFAULT_POINTS);
    expect(r.find((x) => x.playerId === 'a')!.pj).toBe(1);
  });
  it('ignora jugadores borrados y los que no jugaron', () => {
    const r = computeTable([M('2026-02-01', ['a', 'zz'], ['b'], 1, 0)], players, DEFAULT_POINTS);
    expect(r.map((x) => x.playerId).sort()).toEqual(['a', 'b']);
  });
  it('leaders respeta el mínimo de partidos para win rate', () => {
    const l = leaders(rows, 3, 60);
    expect(l.winRateMinMatches).toBe(2);
    expect(l.bestWinRate?.playerId).toBe('b');
    expect(l.topScorer?.playerId).toBe('c');
  });
  it('head to head', () => {
    expect(headToHead(matches)).toEqual({ a: 1, b: 1, draws: 1, total: 3 });
  });
});

describe('meses', () => {
  it('mes anterior cruza el año', () => {
    expect(previousMonthKey('2026-01-15')).toBe('2025-12');
    expect(previousMonthKey('2026-11-29')).toBe('2026-10');
  });
  it('premios del mes', () => {
    const ms = [
      M('2026-10-01', ['a'], ['b'], 1, 0, { goals: { a: 1 }, motm: 'a' }),
      M('2026-10-08', ['a'], ['b'], 0, 3, { goals: { b: 3 }, motm: 'b' }),
      M('2026-11-01', ['c'], ['d'], 9, 0, { goals: { c: 9 }, motm: 'c' }),
    ];
    const aw = monthAwards(ms, players, DEFAULT_POINTS, '2026-10');
    expect(aw.matches).toBe(2);
    expect(aw.topScorer?.playerId).toBe('b');
    expect(aw.mvp?.playerId).toBeDefined();
  });
});
