import { describe, expect, it } from 'vitest';
import { balanceTeams, ratingOf } from './teams';
import { DEFAULT_POINTS } from './types';

describe('ratingOf', () => {
  it('sin partidos queda en el promedio', () => expect(ratingOf(undefined, DEFAULT_POINTS)).toBe(2));
  it('con pocos partidos se acerca al promedio', () => {
    const one = { playerId: 'x', pj: 1, pg: 1, pe: 0, pp: 0, goals: 0, motm: 0, points: 3, winRate: 1, form: [] };
    expect(ratingOf(one, DEFAULT_POINTS)).toBeLessThan(2.3);
  });
});

describe('balanceTeams', () => {
  const r: Record<string, number> = { a: 10, b: 9, c: 2, d: 1, e: 5, f: 5, g: 6, h: 4 };
  it('separa a los dos cracks y empareja', () => {
    const s = balanceTeams(Object.keys(r), (id) => r[id], () => false);
    expect(s.teamA.length).toBe(4);
    expect(s.teamA.includes('a')).not.toBe(s.teamA.includes('b'));
    expect(Math.abs(s.ratingA - s.ratingB)).toBeLessThanOrEqual(1);
    expect(s.balance).toBeGreaterThan(90);
  });
  it('separa a los arqueros', () => {
    const keepers = new Set(['c', 'd']);
    const s = balanceTeams(Object.keys(r), (id) => r[id], (id) => keepers.has(id));
    expect(s.teamA.filter((x) => keepers.has(x)).length).toBe(1);
  });
  it('cantidad impar', () => {
    const s = balanceTeams(['a', 'b', 'c', 'd', 'e'], (id) => r[id], () => false);
    expect(s.teamA.length + s.teamB.length).toBe(5);
    expect(Math.abs(s.teamA.length - s.teamB.length)).toBe(1);
  });
});
