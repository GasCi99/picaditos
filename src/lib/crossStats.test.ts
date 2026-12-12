import { describe, expect, it } from 'vitest';
import { bestDuos, groupRecords, headToHeadPlayers, pairStats, playerInsights, streaksFor, topRivalries } from './crossStats';
import type { Match } from './types';

let n = 0;
const M = (date: string, teamA: string[], teamB: string[], scoreA: number, scoreB: number, goals: Record<string, number> = {}): Match => ({
  id: `m${n++}`, date, teamA, teamB, scoreA, scoreB, goals, motm: null, voteRequested: false, createdBy: 'x', createdAt: n,
});

// a y b juntos ganan siempre; c le gana siempre a a
const ms = [
  M('2026-01-06', ['a', 'b'], ['c', 'd'], 3, 1, { a: 3 }),
  M('2026-01-13', ['a', 'b'], ['c', 'd'], 2, 0),
  M('2026-01-20', ['a', 'b'], ['c', 'd'], 1, 0),
  M('2026-01-27', ['a', 'd'], ['c', 'b'], 0, 4, { c: 4 }),
  M('2026-02-03', ['a', 'd'], ['c', 'b'], 1, 2),
  M('2026-02-10', ['a', 'd'], ['c', 'b'], 0, 1),
  M('2026-02-17', ['b'], ['c', 'd'], 2, 2), // a falta
];

describe('duplas y rivales', () => {
  const pairs = pairStats(ms);
  it('cuenta partidos juntos y en contra', () => {
    const ab = pairs.get('a|b')!;
    expect(ab.together).toEqual({ pj: 3, w: 3, d: 0, l: 0 });
    expect(ab.against).toEqual({ pj: 3, w: 0, d: 0, l: 3 }); // desde a: perdió las 3 contra b
  });
  it('mejor dupla', () => {
    expect(bestDuos(pairs, 3)[0]).toMatchObject({ a: 'a', b: 'b', rec: { w: 3 } });
  });
  it('rivalidad más repetida', () => {
    const top = topRivalries(pairs, 1)[0];
    // b y d se enfrentaron en 7 de los 7 partidos... salvo cuando jugaron juntos: nunca
    expect(top.against.pj).toBe(7);
    expect([top.a, top.b]).toEqual(['b', 'd']);
  });
  it('cara a cara entre dos jugadores', () => {
    const h = headToHeadPlayers(ms, 'a', 'c');
    expect(h.against).toEqual({ pj: 6, w: 3, d: 0, l: 3 });
    expect(h.together.pj).toBe(0);
    expect([h.goalsA, h.goalsB]).toEqual([3, 4]);
  });
});

describe('jugador', () => {
  it('rachas y presentismo', () => {
    const s = streaksFor(ms, 'a');
    expect(s.bestWin).toBe(3);
    expect(s.worstLosing).toBe(3);
    expect(s.currentAttendance).toBe(0); // faltó al último
    expect(s.bestAttendance).toBe(6);
    expect(streaksFor(ms, 'b').currentType).toBe('D');
  });
  it('insights: compañero ideal y bestia negra', () => {
    const i = playerInsights(ms, 'a');
    expect(i.bestPartner?.partner).toBe('b');
    expect(i.worstPartner?.partner).toBe('d');
    expect(i.nemesis?.rival).toBe('b'); // contra b perdió las 3
    expect(i.favoriteVictim?.rival).toBe('d'); // contra d ganó las 3
    expect(i.attendancePct).toBeCloseTo(6 / 7);
    expect(i.hatTricks).toBe(1);
    expect(i.byTeam[0].pj).toBe(6);
  });
  it('bestia negra cuando pierde más de lo que gana', () => {
    const i = playerInsights(ms, 'd');
    expect(i.nemesis?.rival).toBeDefined();
  });
});

describe('récords', () => {
  const r = groupRecords(ms, ['a', 'b', 'c', 'd']);
  it('goleada, partido con más goles y mejor actuación', () => {
    expect(r.biggestWin?.diff).toBe(4);
    expect(r.mostGoalsMatch?.total).toBe(4);
    expect(r.bestIndividual).toMatchObject({ pid: 'c', goals: 4 });
  });
  it('rachas del grupo', () => {
    expect(r.longestAttendance?.n).toBe(7); // c, d o b fueron a todos
    expect(r.longestWinStreak).toEqual({ pid: 'b', n: 6 }); // b ganó del 1 al 6
  });
});
