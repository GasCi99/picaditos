// Lee un partido pegado como texto (por ejemplo, el mensaje que se manda por WhatsApp)
// y lo convierte en equipos, goles, resultado, figura y fecha.
//
// Formatos que entiende (se pueden mezclar):
//   Claro 5: Juan 2, Pedro, Nacho (3)
//   Oscuro 3 - Lucas x2, Tomi ⚽, Beto
//
//   Claro
//   1. Juan 2
//   2- Pedro
//   Oscuro:
//   - Lucas ⚽⚽
//
//   Resultado: 5-3      Figura: Nacho      Fecha: 24/11

export interface PastedEntry {
  raw: string;
  name: string;
  goals: number;
}

export interface PastedMatch {
  teamA: PastedEntry[];
  teamB: PastedEntry[];
  scoreA: number | null;
  scoreB: number | null;
  motm: string | null;
  /** "YYYY-MM-DD" si se encontró una fecha */
  date: string | null;
  warnings: string[];
}

export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const GENERIC_HEADERS = [
  /^(equipo|team|eq)\.?\s*(1|a|uno)$/,
  /^(equipo|team|eq)\.?\s*(2|b|dos)$/,
];

/** Saca el número de goles de un nombre: "Juan 2", "Juan (2)", "Juan x2", "Juan ⚽⚽", "Juan 2 goles". */
export function parseEntry(raw: string): PastedEntry | null {
  let s = raw.trim();
  // viñetas y numeración: "1.", "2-", "3)", "-", "•", "*"
  s = s.replace(/^\s*(\d{1,2}\s*[.)\-–]|[-–•*·>])\s*/, '');
  let goals = 0;
  const balls = (s.match(/⚽/g) || []).length;
  if (balls) { goals = balls; s = s.replace(/⚽/g, ' '); }
  const patterns: RegExp[] = [
    /\(\s*(\d{1,2})\s*\)\s*$/, // (2)
    /\bx\s*(\d{1,2})\s*$/i, // x2
    /\s(\d{1,2})\s*(goles?|g)\s*$/i, // 2 goles
    /\s(\d{1,2})\s*$/, // Juan 2
  ];
  for (const p of patterns) {
    const m = s.match(p);
    if (m) { goals += Number(m[1]); s = s.slice(0, m.index).trim(); break; }
  }
  s = s.replace(/[⭐🌟✨🔥💪👏🏆🥇]/gu, '').replace(/[\s,;.]+$/, '').replace(/\s+/g, ' ').trim();
  if (!s || !/\p{L}/u.test(s)) return null;
  return { raw: raw.trim(), name: s, goals: Math.min(goals, 30) };
}

function parseDate(line: string, today: Date): string | null {
  const m = line.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/);
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]);
  if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
  let y = m[3] ? Number(m[3]) : today.getFullYear();
  if (y < 100) y += 2000;
  // Sin año y la fecha "queda en el futuro": es del año pasado (p. ej. pegar en enero un partido de diciembre)
  if (!m[3] && new Date(y, mo - 1, d) > new Date(today.getTime() + 2 * 86400000)) y--;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** ¿La línea arranca con el nombre de un equipo? Devuelve 0/1, el resto de la línea y el número que lo sigue. */
function teamHeader(line: string, teamNames: [string, string]): { idx: 0 | 1; rest: string; score: number | null } | null {
  const n = norm(line);
  const candidates: { idx: 0 | 1; key: string }[] = [
    { idx: 0, key: norm(teamNames[0]) },
    { idx: 1, key: norm(teamNames[1]) },
  ];
  for (const { idx, key } of candidates) {
    if (!key) continue;
    if (n === key || n.startsWith(key + ' ')) {
      // Recortamos el nombre del equipo de la línea original (respetando mayúsculas de los jugadores)
      const re = new RegExp('^\\s*[^\\p{L}\\d]*' + teamNames[idx].trim().split(/\s+/).map(escapeRe).join('\\s+'), 'iu');
      let rest = line.replace(re, '');
      if (rest === line) rest = line.slice(line.toLowerCase().indexOf(teamNames[idx].toLowerCase()) + teamNames[idx].length);
      const sm = rest.match(/^\s*\(?\s*(\d{1,2})\s*\)?\s*(?=[:\-–=]|$)/);
      const score = sm ? Number(sm[1]) : null;
      if (sm) rest = rest.slice(sm[0].length);
      rest = rest.replace(/^\s*[:\-–=]\s*/, '');
      return { idx, rest, score };
    }
  }
  const head = n.split(' ').slice(0, 2).join(' ');
  for (let i = 0; i < GENERIC_HEADERS.length; i++) {
    if (GENERIC_HEADERS[i].test(head) || GENERIC_HEADERS[i].test(n)) {
      return { idx: i as 0 | 1, rest: line.includes(':') ? line.split(':').slice(1).join(':') : '', score: null };
    }
  }
  return null;
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const splitPlayers = (s: string) =>
  s
    .split(/[,;\n]|\s+y\s+|\s+-\s+|\s+\/\s+/)
    .map((x) => x.trim())
    .filter(Boolean);

export function parsePastedMatch(text: string, teamNames: [string, string], today = new Date()): PastedMatch {
  const out: PastedMatch = { teamA: [], teamB: [], scoreA: null, scoreB: null, motm: null, date: null, warnings: [] };
  let current: 0 | 1 | null = null;
  let headersSeen = 0;
  const lines = text.replace(/\r/g, '').split('\n');

  for (const rawLine of lines) {
    const line = rawLine.replace(/\*|_|~/g, '').trim(); // formato de WhatsApp
    if (!line) continue;
    const n = norm(line);

    // Figura / MVP
    const fm = line.match(/^\s*(?:[⭐🌟]\s*)?(figura|mvp|mejor jugador|jugador del partido|crack)\s*(del partido)?\s*[:\-–=]?\s*(.+)$/iu);
    if (fm) { out.motm = parseEntry(fm[3])?.name ?? null; continue; }
    if (/^[⭐🌟]/u.test(line)) { out.motm = parseEntry(line.replace(/^[⭐🌟]+/u, ''))?.name ?? null; continue; }

    // Fecha
    // (solo con / o . para no confundir "4-4" con una fecha)
    if (/\d{1,2}[/.]\d{1,2}/.test(line) && line.split(/\s+/).length <= 6 && !teamHeader(line, teamNames)) {
      const d = parseDate(line, today);
      if (d) { out.date = d; continue; }
    }

    // Resultado suelto: "5-3", "Resultado: 5 a 3", "Claro 5 vs 3 Oscuro"
    const rm = line.match(/^(?:resultado|final|score)?\s*[:\-–=]?\s*(\d{1,2})\s*(?:-|–|a|vs|x)\s*(\d{1,2})\s*$/i);
    if (rm) { out.scoreA = Number(rm[1]); out.scoreB = Number(rm[2]); continue; }
    const vs = line.match(new RegExp(`^${escapeRe(teamNames[0])}\\s*(\\d{1,2})\\s*(?:-|–|a|vs|x)\\s*(\\d{1,2})\\s*${escapeRe(teamNames[1])}$`, 'i'));
    if (vs) { out.scoreA = Number(vs[1]); out.scoreB = Number(vs[2]); continue; }

    // Encabezado de equipo (con o sin jugadores en la misma línea)
    const h = teamHeader(line, teamNames);
    const genericHeader = !h && /:\s*$/.test(line) && !line.includes(',') && headersSeen < 2;
    if (h || genericHeader) {
      const idx: 0 | 1 = h ? h.idx : (headersSeen === 0 ? 0 : 1);
      current = idx;
      headersSeen++;
      if (h?.score != null) idx === 0 ? (out.scoreA = h.score) : (out.scoreB = h.score);
      const rest = h ? h.rest : '';
      for (const p of splitPlayers(rest)) {
        const e = parseEntry(p);
        if (e) (idx === 0 ? out.teamA : out.teamB).push(e);
      }
      continue;
    }
    if (/^(vs|contra|versus)\.?$/i.test(n)) { current = current === 0 ? 1 : 0; headersSeen++; continue; }

    if (current === null) {
      out.warnings.push(`No sé de qué equipo es: "${line}"`);
      continue;
    }
    for (const p of splitPlayers(line)) {
      const e = parseEntry(p);
      if (e) (current === 0 ? out.teamA : out.teamB).push(e);
    }
  }

  const sum = (es: PastedEntry[]) => es.reduce((a, e) => a + e.goals, 0);
  if (out.scoreA == null && out.teamA.length) out.scoreA = sum(out.teamA);
  if (out.scoreB == null && out.teamB.length) out.scoreB = sum(out.teamB);
  if (!out.teamA.length && !out.teamB.length) out.warnings.push('No encontré equipos. Escribí el nombre de cada equipo y abajo (o al lado) sus jugadores.');
  return out;
}

// ---------- Asociar nombres escritos con los jugadores del grupo ----------

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

export interface NameMatch {
  playerId: string | null;
  /** exacto, parecido (posible error de tipeo) o nuevo */
  kind: 'exact' | 'fuzzy' | 'new';
}

/** Busca a qué jugador del grupo se refiere un nombre escrito. */
export function matchName(name: string, players: { id: string; name: string }[]): NameMatch {
  const n = norm(name);
  const list = players.map((p) => ({ id: p.id, n: norm(p.name) }));
  const exact = list.find((p) => p.n === n);
  if (exact) return { playerId: exact.id, kind: 'exact' };
  // "Juan P" → "Juan Pintos"; "Pintos" → "Juan Pintos"
  const partial = list.filter((p) => p.n.startsWith(n + ' ') || p.n.endsWith(' ' + n) || (n.length >= 4 && p.n.startsWith(n)));
  if (partial.length === 1) return { playerId: partial[0].id, kind: 'fuzzy' };
  if (n.length >= 4) {
    const close = list.filter((p) => lev(p.n, n) <= (n.length >= 7 ? 2 : 1));
    if (close.length === 1) return { playerId: close[0].id, kind: 'fuzzy' };
  }
  return { playerId: null, kind: 'new' };
}

/** Lista de nombres pegada (uno por línea, con comas, numerada, etc.) */
export function parseNameList(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of text.replace(/\r/g, '').split(/[\n,;]+/)) {
    const e = parseEntry(piece);
    if (!e) continue;
    const name = e.name.replace(/\s*\(.*\)$/, '').slice(0, 40);
    const k = norm(name);
    if (k && !seen.has(k)) { seen.add(k); out.push(name); }
  }
  return out;
}
