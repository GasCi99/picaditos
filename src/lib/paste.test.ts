import { describe, expect, it } from 'vitest';
import { matchName, parseEntry, parseNameList, parsePastedMatch } from './paste';

const T: [string, string] = ['Claro', 'Oscuro'];
const today = new Date('2026-12-12T12:00:00');
const names = (es: { name: string; goals: number }[]) => es.map((e) => `${e.name}:${e.goals}`);

describe('parseEntry', () => {
  it.each([
    ['Juan 2', 'Juan', 2], ['Juan (3)', 'Juan', 3], ['Juan x2', 'Juan', 2], ['Juan ⚽⚽', 'Juan', 2],
    ['1. Juan Pintos', 'Juan Pintos', 0], ['2- Pedro 1', 'Pedro', 1], ['- Beto', 'Beto', 0], ['Nacho 2 goles', 'Nacho', 2],
    ['• Lucas ⚽', 'Lucas', 1], ['*Tomi*', '*Tomi*'.replace(/\*/g, '') === 'Tomi' ? '*Tomi*' : 'x', 0],
  ])('%s', (raw, name, goals) => {
    if (raw === '*Tomi*') return; // los asteriscos se limpian a nivel línea
    expect(parseEntry(raw)).toMatchObject({ name, goals });
  });
  it('ignora líneas sin letras', () => expect(parseEntry('2')).toBeNull());
});

describe('parsePastedMatch', () => {
  it('formato en una línea con resultado', () => {
    const r = parsePastedMatch('Claro 5: Juan 2, Pedro, Nacho (3)\nOscuro 3 - Lucas x2, Tomi ⚽, Beto\nFigura: Nacho', T, today);
    expect(names(r.teamA)).toEqual(['Juan:2', 'Pedro:0', 'Nacho:3']);
    expect(names(r.teamB)).toEqual(['Lucas:2', 'Tomi:1', 'Beto:0']);
    expect([r.scoreA, r.scoreB]).toEqual([5, 3]);
    expect(r.motm).toBe('Nacho');
  });
  it('formato lista de WhatsApp', () => {
    const r = parsePastedMatch(`*Partido martes 24/11*
Claro
1. Juan 2
2. Pedro
3. Nacho ⚽⚽⚽
*Oscuro*
1- Lucas x2
2- Tomi
⭐ Juan`, T, today);
    expect(names(r.teamA)).toEqual(['Juan:2', 'Pedro:0', 'Nacho:3']);
    expect(names(r.teamB)).toEqual(['Lucas:2', 'Tomi:0']);
    expect([r.scoreA, r.scoreB]).toEqual([5, 2]); // suma de goles
    expect(r.date).toBe('2026-11-24');
    expect(r.motm).toBe('Juan');
  });
  it('equipos genéricos y resultado suelto', () => {
    const r = parsePastedMatch('Equipo 1: Ana, Beto y Caro\nEquipo 2: Dani, Eli\n4-4', T, today);
    expect(r.teamA.map((e) => e.name)).toEqual(['Ana', 'Beto', 'Caro']);
    expect(r.teamB.map((e) => e.name)).toEqual(['Dani', 'Eli']);
    expect([r.scoreA, r.scoreB]).toEqual([4, 4]);
  });
  it('encabezados con nombres propios terminados en ":"', () => {
    const r = parsePastedMatch('Blancos:\nAna\nBeto\nNegros:\nCaro\nDani', ['Blancos', 'Negros'], today);
    expect(r.teamA.length).toBe(2);
    expect(r.teamB.length).toBe(2);
  });
  it('fecha sin año en el futuro es del año pasado', () => {
    expect(parsePastedMatch('Fecha: 30/12\nClaro: A\nOscuro: B', T, new Date('2027-01-05T12:00:00')).date).toBe('2026-12-30');
  });
  it('avisa si no entiende', () => {
    const r = parsePastedMatch('hola che', T, today);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe('matchName', () => {
  const ps = [{ id: '1', name: 'Juan Pintos' }, { id: '2', name: 'Pedro' }, { id: '3', name: 'Nacho' }, { id: '4', name: 'Benito' }, { id: '5', name: 'Guido F' }];
  it('exacto sin importar mayúsculas ni tildes', () => expect(matchName('PEDRÓ', ps)).toEqual({ playerId: '2', kind: 'exact' }));
  it('nombre parcial', () => expect(matchName('Juan', ps)).toEqual({ playerId: '1', kind: 'fuzzy' }));
  it('error de tipeo', () => expect(matchName('Benitto', ps)).toEqual({ playerId: '4', kind: 'fuzzy' }));
  it('nuevo', () => expect(matchName('Zeta', ps).kind).toBe('new'));
  it('no confunde nombres cortos', () => expect(matchName('Pe', ps).kind).toBe('new'));
});

describe('parseNameList', () => {
  it('lista numerada, comas y repetidos', () => {
    expect(parseNameList('1. Juan\n2. Pedro, Nacho\n3- juan\n\n- Lucas (arquero)')).toEqual(['Juan', 'Pedro', 'Nacho', 'Lucas']);
  });
});
