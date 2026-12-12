// Armador de equipos parejos a partir del historial de cada jugador.
import type { PlayerRow } from './stats';
import type { Player, PointsConfig } from './types';

/**
 * Nivel de un jugador: puntos por partido "suavizados" (con pocos partidos se acerca al promedio),
 * más un poco por goles. Un invitado sin partidos queda en el promedio.
 */
export function ratingOf(row: PlayerRow | undefined, points: PointsConfig): number {
  const avg = (points.win + points.loss) / 2;
  const k = 5; // partidos "imaginarios" al promedio
  if (!row) return avg;
  const ppg = (row.points + avg * k) / (row.pj + k);
  const gpg = row.pj ? row.goals / row.pj : 0;
  return ppg + Math.min(gpg, 3) * 0.15;
}

export interface Split {
  teamA: string[];
  teamB: string[];
  ratingA: number;
  ratingB: number;
  /** 0-100: qué tan parejo quedó */
  balance: number;
}

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Busca la división más pareja. Además intenta separar a los arqueros.
 * `seed` permite pedir otra combinación igual de pareja ("Mezclar de nuevo").
 */
export function balanceTeams(ids: string[], rating: (id: string) => number, isKeeper: (id: string) => boolean, seed = 1): Split {
  const rand = rng(seed * 7919 + ids.length);
  const n = ids.length;
  const sizeA = Math.ceil(n / 2);
  const keepers = ids.filter(isKeeper);
  const cost = (a: string[]) => {
    const sa = a.reduce((s, id) => s + rating(id), 0);
    const sb = ids.filter((id) => !a.includes(id)).reduce((s, id) => s + rating(id), 0);
    const ka = a.filter(isKeeper).length;
    const keeperPenalty = keepers.length >= 2 ? Math.abs(ka - (keepers.length - ka)) * 2 : 0;
    // Con cantidad impar, se compara el promedio por jugador
    const diff = n % 2 ? Math.abs(sa / sizeA - sb / (n - sizeA)) * sizeA : Math.abs(sa - sb);
    return diff + keeperPenalty;
  };

  let best: string[] = [];
  let bestCost = Infinity;
  const candidates: { a: string[]; c: number }[] = [];
  for (let t = 0; t < 60; t++) {
    const shuffled = [...ids].sort(() => rand() - 0.5);
    let a = shuffled.slice(0, sizeA);
    let c = cost(a);
    // Mejora local: intercambiar de a un jugador mientras mejore
    for (let improved = true; improved; ) {
      improved = false;
      for (const x of [...a]) {
        for (const y of ids.filter((id) => !a.includes(id))) {
          const na = a.map((id) => (id === x ? y : id));
          const nc = cost(na);
          if (nc < c - 1e-9) { a = na; c = nc; improved = true; break; }
        }
        if (improved) break;
      }
    }
    candidates.push({ a, c });
    if (c < bestCost) { best = a; bestCost = c; }
  }
  // Entre las casi-óptimas, elegir una según la semilla (para que "Mezclar" dé otra opción)
  const keyOf = (a: string[]) => [...a].sort().join(',');
  const near = [...new Map(candidates.filter((x) => x.c <= bestCost + 0.35).map((x) => [keyOf(x.a), x.a])).values()];
  const chosen = near.length ? near[Math.floor(rand() * near.length)] : best;
  const teamA = ids.filter((id) => chosen.includes(id));
  const teamB = ids.filter((id) => !chosen.includes(id));
  const ratingA = teamA.reduce((s, id) => s + rating(id), 0);
  const ratingB = teamB.reduce((s, id) => s + rating(id), 0);
  const avgA = ratingA / (teamA.length || 1), avgB = ratingB / (teamB.length || 1);
  const balance = Math.round(100 - (Math.abs(avgA - avgB) / Math.max(avgA, avgB, 0.01)) * 100);
  return { teamA, teamB, ratingA, ratingB, balance: Math.max(0, Math.min(100, balance)) };
}

export const isKeeperPlayer = (p?: Player) => p?.position === 'Arquero';
