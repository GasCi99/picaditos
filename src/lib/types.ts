// Modelo de datos de Picaditos (Firestore)
//
// slugs/{slug}                         -> { groupId, ownerUid }            (para que cada link sea único)
// groups/{groupId}                     -> Group                            (público)
// groups/{groupId}/private/invite      -> { code }                         (solo admins)
// groups/{groupId}/members/{uid}       -> Member                           (solo miembros)
// groups/{groupId}/players/{playerId}  -> Player                           (público)
// groups/{groupId}/contacts/{playerId} -> { email }                        (solo admins: mails para votar)
// groups/{groupId}/matches/{matchId}   -> Match                            (público)
// groups/{groupId}/matches/{id}/voteTokens/{token} y /votes/{playerId}     (solo servidor)

export type Role = 'owner' | 'admin' | 'member';

export interface Schedule {
  /** Días de la semana en que se juega: 0 = domingo … 6 = sábado */
  days: number[];
  /** Hora de inicio, "HH:MM" en la zona horaria del grupo */
  time: string;
  /** Zona horaria IANA, p. ej. "America/Argentina/Buenos_Aires" */
  timezone: string;
  /** Duración aproximada en minutos (para saber cuándo terminó) */
  durationMin: number;
}

export interface PointsConfig {
  win: number;
  draw: number;
  loss: number;
}

export interface TeamConfig {
  name: string;
  color: string; // hex
}

export interface Group {
  id: string;
  name: string;
  slug: string;
  sport: string;
  ownerUid: string;
  adminUids: string[];
  teams: [TeamConfig, TeamConfig];
  points: PointsConfig;
  schedule: Schedule;
  /** % mínimo de partidos jugados para figurar en "mejor % de victorias" */
  winRateMinPct: number;
  remindersEnabled: boolean;
  votingEnabled: boolean;
  /** Horas que queda abierta la votación de la figura */
  votingHours: number;
  createdAt: number;
  /** Uso interno de los recordatorios (lo escribe el servidor) */
  reminder?: { date: string; count: number };
  /** Plan del grupo (lo escribe solo el servidor al confirmar un pago) */
  plan?: GroupPlan;
}

export interface GroupPlan {
  tier: 'free' | 'pro';
  /** Vence (ms) */
  until: number;
  since: number;
  period?: 'month' | 'year';
  /** true mientras los pagos son de prueba */
  simulated: boolean;
}

export interface Payment {
  id: string;
  amount: number;
  currency: string;
  method: string;
  period: 'month' | 'year';
  byUid: string;
  at: number;
  simulated: boolean;
}

export interface Member {
  uid: string;
  groupId: string;
  role: Role;
  displayName: string;
  email: string;
  photoURL?: string;
  /** Jugador del grupo con el que se identifica este usuario */
  playerId?: string | null;
  joinedAt: number;
  inviteCode?: string;
}

export type Position = 'Arquero' | 'Defensor' | 'Mediocampista' | 'Delantero';

export interface Player {
  id: string;
  name: string;
  photoUrl?: string;
  position?: Position | '';
  /** Jugador habitual del grupo o invitado ("random") */
  regular: boolean;
  createdAt: number;
}

export interface VotingState {
  status: 'open' | 'closed';
  closesAt: number;
  /** playerId -> cantidad de votos. Se publica recién al cerrar
   *  (mientras está abierta, el parcial está en matches/{id}/live/tally, solo admins). */
  tally?: Record<string, number>;
  voters: number;
  invited: number;
  /** Si hubo empate al cerrar, los empatados (el admin elige) */
  tied?: string[];
  /** Ya se mandó el mail anunciando la figura */
  announced?: boolean;
}

export interface Match {
  id: string;
  /** Fecha local del partido, "YYYY-MM-DD" */
  date: string;
  /** IDs de jugadores de cada equipo */
  teamA: string[];
  teamB: string[];
  scoreA: number;
  scoreB: number;
  /** playerId -> goles */
  goals: Record<string, number>;
  /** Figura del partido (playerId) */
  motm: string | null;
  /** Si se pide votación por mail al guardar */
  voteRequested: boolean;
  voting?: VotingState;
  notes?: string;
  createdBy: string;
  createdAt: number;
}

export type Result = 'A' | 'B' | 'draw';

export const resultOf = (m: Pick<Match, 'scoreA' | 'scoreB'>): Result =>
  m.scoreA > m.scoreB ? 'A' : m.scoreB > m.scoreA ? 'B' : 'draw';

export const seasonOf = (m: Pick<Match, 'date'>): number => Number(m.date.slice(0, 4));

export const DEFAULT_POINTS: PointsConfig = { win: 3, draw: 2, loss: 1 };
export const DEFAULT_TEAMS: [TeamConfig, TeamConfig] = [
  { name: 'Claro', color: '#e8e4d8' },
  { name: 'Oscuro', color: '#1c2a22' },
];
export const POSITIONS: Position[] = ['Arquero', 'Defensor', 'Mediocampista', 'Delantero'];
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
