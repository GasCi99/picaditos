import type { Match, Player } from './types';
import { resultOf } from './types';

const cell = (v: string | number) => {
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Historial completo en CSV (abre bien en Excel y Google Sheets). Una fila por jugador por partido. */
export function matchesToCsv(matches: Match[], players: Player[], teamNames: [string, string]): string {
  const name = new Map(players.map((p) => [p.id, p.name]));
  const n = (id: string) => name.get(id) ?? 'Jugador borrado';
  const head = ['fecha', 'equipo', 'jugador', 'goles', 'resultado', `goles ${teamNames[0]}`, `goles ${teamNames[1]}`, 'figura'];
  const lines = [head.map(cell).join(',')];
  for (const m of [...matches].sort((a, b) => a.date.localeCompare(b.date))) {
    const r = resultOf(m);
    for (const [side, ids] of [[0, m.teamA], [1, m.teamB]] as const) {
      for (const id of ids) {
        const out = r === 'draw' ? 'E' : (r === 'A') === (side === 0) ? 'G' : 'P';
        lines.push([m.date, teamNames[side], n(id), m.goals[id] || 0, out, m.scoreA, m.scoreB, m.motm === id ? 'sí' : ''].map(cell).join(','));
      }
    }
  }
  return '﻿' + lines.join('\n');
}

export function downloadText(text: string, filename: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
