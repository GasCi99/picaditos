// Estadísticas cruzadas: duplas, cara a cara, rachas, presentismo y récords.
// Igual que la tabla, todo se calcula a partir de los partidos.
import { resultOf, type Match } from './types';
import { outcomeFor, sortMatchesDesc, type Outcome } from './stats';

export interface Record3 { pj: number; w: number; d: number; l: number }
const empty = (): Record3 => ({ pj: 0, w: 0, d: 0, l: 0 });
const add = (r: Record3, o: Outcome) => { r.pj++; if (o === 'W') r.w++; else if (o === 'D') r.d++; else r.l++; };
export const winPct = (r: Record3) => (r.pj ? r.w / r.pj : 0);
/** Puntos por partido (3/1/0 estilo fútbol) para ordenar duplas y rivales con poca muestra */
const ppg = (r: Record3) => (r.pj ? (3 * r.w + r.d) / r.pj : 0);

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface PairStats {
  a: string;
  b: string;
  /** Jugando juntos (resultado desde el punto de vista de la dupla) */
  together: Record3;
  /** Jugando en contra: w = ganó a, l = ganó b */
  against: Record3;
}

export function pairStats(matches: Match[]): Map<string, PairStats> {
  const map = new Map<string, PairStats>();
  const get = (x: string, y: string) => {
    const k = pairKey(x, y);
    let p = map.get(k);
    if (!p) {
      const [a, b] = x < y ? [x, y] : [y, x];
      p = { a, b, together: empty(), against: empty() };
      map.set(k, p);
    }
    return p;
  };
  for (const m of matches) {
    const r = resultOf(m);
    const A = [...new Set(m.teamA)], B = [...new Set(m.teamB)];
    for (const [team, won] of [[A, r === 'A'], [B, r === 'B']] as const) {
      for (let i = 0; i < team.length; i++)
        for (let j = i + 1; j < team.length; j++)
          add(get(team[i], team[j]).together, r === 'draw' ? 'D' : won ? 'W' : 'L');
    }
    for (const x of A)
      for (const y of B) {
        const p = get(x, y);
        // desde el punto de vista de p.a
        const aIsX = p.a === x;
        const aWon = r === 'draw' ? null : (r === 'A') === aIsX;
        add(p.against, aWon === null ? 'D' : aWon ? 'W' : 'L');
      }
  }
  return map;
}

export interface Duo { a: string; b: string; rec: Record3 }

export function bestDuos(pairs: Map<string, PairStats>, minPj: number, limit = 10): Duo[] {
  return [...pairs.values()]
    .filter((p) => p.together.pj >= minPj)
    .map((p) => ({ a: p.a, b: p.b, rec: p.together }))
    .sort((x, y) => winPct(y.rec) - winPct(x.rec) || ppg(y.rec) - ppg(x.rec) || y.rec.pj - x.rec.pj)
    .slice(0, limit);
}

export function worstDuos(pairs: Map<string, PairStats>, minPj: number, limit = 5): Duo[] {
  return [...pairs.values()]
    .filter((p) => p.together.pj >= minPj)
    .map((p) => ({ a: p.a, b: p.b, rec: p.together }))
    .sort((x, y) => winPct(x.rec) - winPct(y.rec) || ppg(x.rec) - ppg(y.rec) || y.rec.pj - x.rec.pj)
    .slice(0, limit);
}

/** Los cruces más repetidos (más veces en equipos contrarios). */
export function topRivalries(pairs: Map<string, PairStats>, limit = 10) {
  return [...pairs.values()]
    .filter((p) => p.against.pj > 0)
    .sort((x, y) => y.against.pj - x.against.pj || Math.abs(y.against.w - y.against.l) - Math.abs(x.against.w - x.against.l))
    .slice(0, limit);
}

/** Cara a cara entre dos jugadores, desde el punto de vista de `a`. */
export function headToHeadPlayers(matches: Match[], a: string, b: string) {
  const together = empty(), against = empty();
  let goalsA = 0, goalsB = 0;
  const list: { match: Match; same: boolean; outcomeA: Outcome }[] = [];
  for (const m of sortMatchesDesc(matches)) {
    const oa = outcomeFor(m, a), ob = outcomeFor(m, b);
    if (!oa || !ob) continue;
    const same = (m.teamA.includes(a) && m.teamA.includes(b)) || (m.teamB.includes(a) && m.teamB.includes(b));
    add(same ? together : against, oa);
    goalsA += m.goals[a] || 0;
    goalsB += m.goals[b] || 0;
    list.push({ match: m, same, outcomeA: oa });
  }
  return { together, against, goalsA, goalsB, matches: list };
}

export interface Streaks {
  currentType: Outcome | null;
  current: number;
  bestWin: number;
  bestUnbeaten: number;
  worstLosing: number;
  /** Partidos seguidos del grupo a los que fue (mejor y actual) */
  bestAttendance: number;
  currentAttendance: number;
}

export function streaksFor(matches: Match[], pid: string): Streaks {
  const asc = sortMatchesDesc(matches).reverse();
  let win = 0, unb = 0, los = 0, att = 0;
  const s: Streaks = { currentType: null, current: 0, bestWin: 0, bestUnbeaten: 0, worstLosing: 0, bestAttendance: 0, currentAttendance: 0 };
  for (const m of asc) {
    const o = outcomeFor(m, pid);
    if (!o) { att = 0; continue; }
    att++;
    s.bestAttendance = Math.max(s.bestAttendance, att);
    win = o === 'W' ? win + 1 : 0;
    unb = o !== 'L' ? unb + 1 : 0;
    los = o === 'L' ? los + 1 : 0;
    s.bestWin = Math.max(s.bestWin, win);
    s.bestUnbeaten = Math.max(s.bestUnbeaten, unb);
    s.worstLosing = Math.max(s.worstLosing, los);
    if (o === s.currentType) s.current++;
    else { s.currentType = o; s.current = 1; }
  }
  s.currentAttendance = att;
  return s;
}

export interface PlayerInsights {
  bestPartner?: Duo & { partner: string };
  worstPartner?: Duo & { partner: string };
  nemesis?: { rival: string; rec: Record3 };
  favoriteVictim?: { rival: string; rec: Record3 };
  attendancePct: number;
  goalsPerMatch: number;
  bestMatchGoals: number;
  hatTricks: number;
  byTeam: [Record3, Record3];
  streaks: Streaks;
}

export function playerInsights(matches: Match[], pid: string, minPj = 3): PlayerInsights {
  const pairs = pairStats(matches);
  const partners: (Duo & { partner: string })[] = [];
  const rivals: { rival: string; rec: Record3 }[] = [];
  for (const p of pairs.values()) {
    if (p.a !== pid && p.b !== pid) continue;
    const other = p.a === pid ? p.b : p.a;
    if (p.together.pj >= minPj) partners.push({ a: p.a, b: p.b, rec: p.together, partner: other });
    if (p.against.pj >= minPj) {
      // `against` está desde el punto de vista de p.a
      const rec = p.a === pid ? p.against : { pj: p.against.pj, w: p.against.l, d: p.against.d, l: p.against.w };
      rivals.push({ rival: other, rec });
    }
  }
  const by = (f: (r: Record3) => number) => (x: { rec: Record3 }, y: { rec: Record3 }) => f(y.rec) - f(x.rec) || y.rec.pj - x.rec.pj;
  partners.sort(by((r) => winPct(r) * 10 + ppg(r)));
  rivals.sort(by((r) => winPct(r) * 10 + ppg(r)));

  const played = matches.filter((m) => outcomeFor(m, pid));
  const asc = sortMatchesDesc(matches).reverse();
  const firstIdx = asc.findIndex((m) => outcomeFor(m, pid));
  const since = firstIdx >= 0 ? asc.length - firstIdx : 0;
  const goals = played.map((m) => m.goals[pid] || 0);
  const byTeam: [Record3, Record3] = [empty(), empty()];
  for (const m of played) add(byTeam[m.teamA.includes(pid) ? 0 : 1], outcomeFor(m, pid)!);

  const worstPartnerCand = partners.length > 1 ? partners[partners.length - 1] : undefined;
  return {
    bestPartner: partners[0],
    worstPartner: worstPartnerCand && worstPartnerCand.partner !== partners[0]?.partner ? worstPartnerCand : undefined,
    favoriteVictim: rivals[0] && rivals[0].rec.w > rivals[0].rec.l ? rivals[0] : undefined,
    nemesis: rivals.length && rivals[rivals.length - 1].rec.l > rivals[rivals.length - 1].rec.w ? rivals[rivals.length - 1] : undefined,
    attendancePct: since ? played.length / since : 0,
    goalsPerMatch: played.length ? goals.reduce((a, b) => a + b, 0) / played.length : 0,
    bestMatchGoals: Math.max(0, ...goals),
    hatTricks: goals.filter((g) => g >= 3).length,
    byTeam,
    streaks: streaksFor(matches, pid),
  };
}

export interface GroupRecords {
  biggestWin?: { match: Match; diff: number };
  mostGoalsMatch?: { match: Match; total: number };
  bestIndividual?: { match: Match; pid: string; goals: number };
  longestWinStreak?: { pid: string; n: number };
  longestUnbeaten?: { pid: string; n: number };
  longestAttendance?: { pid: string; n: number };
  mostHatTricks?: { pid: string; n: number };
  bestAttendancePct?: { pid: string; pct: number; pj: number };
}

export function groupRecords(matches: Match[], playerIds: string[]): GroupRecords {
  const r: GroupRecords = {};
  for (const m of matches) {
    const diff = Math.abs(m.scoreA - m.scoreB);
    const total = m.scoreA + m.scoreB;
    if (diff > 0 && (!r.biggestWin || diff > r.biggestWin.diff)) r.biggestWin = { match: m, diff };
    if (total > 0 && (!r.mostGoalsMatch || total > r.mostGoalsMatch.total)) r.mostGoalsMatch = { match: m, total };
    for (const [pid, g] of Object.entries(m.goals || {}))
      if (g > 0 && (!r.bestIndividual || g > r.bestIndividual.goals)) r.bestIndividual = { match: m, pid, goals: g };
  }
  const total = matches.length;
  for (const pid of playerIds) {
    const s = streaksFor(matches, pid);
    if (s.bestWin > 1 && (!r.longestWinStreak || s.bestWin > r.longestWinStreak.n)) r.longestWinStreak = { pid, n: s.bestWin };
    if (s.bestUnbeaten > 1 && (!r.longestUnbeaten || s.bestUnbeaten > r.longestUnbeaten.n)) r.longestUnbeaten = { pid, n: s.bestUnbeaten };
    if (s.bestAttendance > 1 && (!r.longestAttendance || s.bestAttendance > r.longestAttendance.n)) r.longestAttendance = { pid, n: s.bestAttendance };
    const ht = matches.filter((m) => (m.goals[pid] || 0) >= 3).length;
    if (ht > 0 && (!r.mostHatTricks || ht > r.mostHatTricks.n)) r.mostHatTricks = { pid, n: ht };
    const pj = matches.filter((m) => m.teamA.includes(pid) || m.teamB.includes(pid)).length;
    // Presentismo sobre el total de partidos del período (mínimo la mitad para que cuente)
    if (total && pj >= total / 2 && (!r.bestAttendancePct || pj / total > r.bestAttendancePct.pct)) r.bestAttendancePct = { pid, pct: pj / total, pj };
  }
  return r;
}
