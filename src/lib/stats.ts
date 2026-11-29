// Estadísticas calculadas siempre a partir de los partidos (nunca se guardan sumas
// en la base: así editar o borrar un partido no puede descuadrar la tabla).
import { resultOf, seasonOf, type Match, type Player, type PointsConfig } from './types';

export type Outcome = 'W' | 'D' | 'L';

export interface PlayerRow {
  playerId: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  goals: number;
  motm: number;
  points: number;
  winRate: number; // 0-1
  form: Outcome[]; // últimos 5, el más reciente primero
}

export function filterSeason(matches: Match[], season: number | 'all'): Match[] {
  return season === 'all' ? matches : matches.filter((m) => seasonOf(m) === season);
}

export function seasonsOf(matches: Match[]): number[] {
  return [...new Set(matches.map(seasonOf))].sort((a, b) => b - a);
}

/** Ordena partidos del más nuevo al más viejo. */
export function sortMatchesDesc(matches: Match[]): Match[] {
  return [...matches].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

export function outcomeFor(m: Match, playerId: string): Outcome | null {
  const inA = m.teamA.includes(playerId);
  const inB = m.teamB.includes(playerId);
  if (!inA && !inB) return null;
  const r = resultOf(m);
  if (r === 'draw') return 'D';
  return (r === 'A') === inA ? 'W' : 'L';
}

export function computeTable(matches: Match[], players: Player[], points: PointsConfig): PlayerRow[] {
  const rows = new Map<string, PlayerRow>();
  const get = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      r = { playerId: id, pj: 0, pg: 0, pe: 0, pp: 0, goals: 0, motm: 0, points: 0, winRate: 0, form: [] };
      rows.set(id, r);
    }
    return r;
  };
  players.forEach((p) => get(p.id));

  for (const m of sortMatchesDesc(matches)) {
    const seen = new Set<string>();
    for (const id of [...m.teamA, ...m.teamB]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const r = get(id);
      const o = outcomeFor(m, id)!;
      r.pj++;
      if (o === 'W') { r.pg++; r.points += points.win; }
      else if (o === 'D') { r.pe++; r.points += points.draw; }
      else { r.pp++; r.points += points.loss; }
      if (r.form.length < 5) r.form.push(o);
    }
    for (const [id, g] of Object.entries(m.goals || {})) {
      if (g > 0) get(id).goals += g;
    }
    if (m.motm) get(m.motm).motm++;
  }

  const list = [...rows.values()];
  list.forEach((r) => (r.winRate = r.pj ? r.pg / r.pj : 0));
  const nameOf = new Map(players.map((p) => [p.id, p.name.toLowerCase()]));
  return list
    // Fuera de la tabla quedan jugadores borrados y los que no jugaron nada
    .filter((r) => nameOf.has(r.playerId) && r.pj > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.pg - a.pg ||
        b.goals - a.goals ||
        (nameOf.get(a.playerId) ?? '').localeCompare(nameOf.get(b.playerId) ?? ''),
    );
}

export interface Leaders {
  mostPlayed?: PlayerRow;
  mostPoints?: PlayerRow;
  topScorer?: PlayerRow;
  bestWinRate?: PlayerRow;
  mostMotm?: PlayerRow;
  winRateMinMatches: number;
}

export function leaders(rows: PlayerRow[], totalMatches: number, winRateMinPct: number): Leaders {
  const best = (score: (r: PlayerRow) => number, pool = rows) =>
    pool.reduce<PlayerRow | undefined>((acc, r) => (score(r) > 0 && (!acc || score(r) > score(acc)) ? r : acc), undefined);
  const winRateMinMatches = Math.max(1, Math.ceil((totalMatches * winRateMinPct) / 100));
  return {
    mostPlayed: best((r) => r.pj),
    mostPoints: best((r) => r.points),
    topScorer: best((r) => r.goals),
    bestWinRate: best((r) => r.winRate, rows.filter((r) => r.pj >= winRateMinMatches)),
    mostMotm: best((r) => r.motm),
    winRateMinMatches,
  };
}

export function headToHead(matches: Match[]) {
  let a = 0, b = 0, d = 0;
  for (const m of matches) {
    const r = resultOf(m);
    if (r === 'A') a++; else if (r === 'B') b++; else d++;
  }
  return { a, b, draws: d, total: matches.length };
}

/** "YYYY-MM" del mes anterior a la fecha local dada ("YYYY-MM-DD"). */
export function previousMonthKey(todayLocal: string): string {
  let y = Number(todayLocal.slice(0, 4));
  let m = Number(todayLocal.slice(5, 7)) - 1;
  if (m === 0) { m = 12; y--; }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** Figura y goleador de un mes ("YYYY-MM"). Empates: gana quien tenga más puntos ese mes. */
export function monthAwards(matches: Match[], players: Player[], points: PointsConfig, monthKey: string) {
  const ms = matches.filter((m) => m.date.startsWith(monthKey));
  const rows = computeTable(ms, players, points);
  const top = (score: (r: PlayerRow) => number) =>
    rows.reduce<PlayerRow | undefined>(
      (acc, r) => (score(r) > 0 && (!acc || score(r) > score(acc) || (score(r) === score(acc) && r.points > acc.points)) ? r : acc),
      undefined,
    );
  return { matches: ms.length, mvp: top((r) => r.motm), topScorer: top((r) => r.goals) };
}

export function pct(x: number) {
  return `${Math.round(x * 100)}%`;
}
