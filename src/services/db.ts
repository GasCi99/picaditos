import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  arrayRemove,
  arrayUnion,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import type { User } from 'firebase/auth';
import { db, functions, SERVER } from '@/firebase';
import { PRO_PRICES } from '@/lib/plans';
import type { Group, Match, Member, Payment, Player } from '@/lib/types';
import { randomCode } from '@/lib/utils';

// ---------- Grupos ----------

export async function findGroupIdBySlug(slug: string): Promise<string | null> {
  const s = await getDoc(doc(db, 'slugs', slug));
  return s.exists() ? (s.data().groupId as string) : null;
}

export async function isSlugTaken(slug: string) {
  return (await getDoc(doc(db, 'slugs', slug))).exists();
}

export function subscribeGroup(gid: string, cb: (g: Group | null) => void, onErr?: (e: Error) => void) {
  return onSnapshot(
    doc(db, 'groups', gid),
    (s) => cb(s.exists() ? ({ id: s.id, ...s.data() } as Group) : null),
    onErr,
  );
}

export type NewGroup = Omit<Group, 'id' | 'ownerUid' | 'adminUids' | 'createdAt' | 'reminder'>;

export async function createGroup(user: User, data: NewGroup, firstPlayers: string[]): Promise<string> {
  const gref = doc(collection(db, 'groups'));
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(gref, { ...data, ownerUid: user.uid, adminUids: [user.uid], createdAt: now });
  batch.set(doc(db, 'slugs', data.slug), { groupId: gref.id, ownerUid: user.uid });
  batch.set(doc(db, 'groups', gref.id, 'private', 'invite'), { code: randomCode(10) });
  batch.set(doc(db, 'groups', gref.id, 'members', user.uid), memberDoc(user, gref.id, 'owner'));
  await batch.commit();

  // Los jugadores van en una segunda escritura: las reglas verifican que seas admin
  // leyendo el grupo, y eso solo funciona una vez que el grupo ya existe.
  const names = [...new Set(firstPlayers.map((n) => n.trim().slice(0, 40)).filter(Boolean))].slice(0, 60);
  if (names.length) {
    const pb = writeBatch(db);
    names.forEach((name, i) =>
      pb.set(doc(collection(db, 'groups', gref.id, 'players')), { name, regular: true, position: '', photoUrl: '', createdAt: now + i }),
    );
    await pb.commit();
  }
  return gref.id;
}

function memberDoc(user: User, gid: string, role: Member['role'], inviteCode?: string): Omit<Member, 'playerId'> & { inviteCode?: string } {
  const m: Omit<Member, 'playerId'> & { inviteCode?: string } = {
    uid: user.uid,
    groupId: gid,
    role,
    displayName: user.displayName || user.email?.split('@')[0] || 'Sin nombre',
    email: user.email || '',
    photoURL: user.photoURL || '',
    joinedAt: Date.now(),
  };
  if (inviteCode) m.inviteCode = inviteCode;
  return m;
}

export async function updateGroup(gid: string, data: Partial<Group>) {
  await updateDoc(doc(db, 'groups', gid), data);
}

export async function getInviteCode(gid: string): Promise<string | null> {
  const s = await getDoc(doc(db, 'groups', gid, 'private', 'invite'));
  return s.exists() ? (s.data().code as string) : null;
}

export async function regenerateInviteCode(gid: string) {
  const code = randomCode(10);
  await setDoc(doc(db, 'groups', gid, 'private', 'invite'), { code });
  return code;
}

export async function joinGroup(user: User, gid: string, code: string) {
  await setDoc(doc(db, 'groups', gid, 'members', user.uid), memberDoc(user, gid, 'member', code));
}

export async function leaveGroup(uid: string, gid: string) {
  await deleteDoc(doc(db, 'groups', gid, 'members', uid));
}

export async function deleteGroup(group: Group) {
  // Borra lo principal. (Los subdocumentos huérfanos no quedan visibles: el grupo ya no existe.)
  const batch = writeBatch(db);
  batch.delete(doc(db, 'slugs', group.slug));
  batch.delete(doc(db, 'groups', group.id));
  await batch.commit();
}

// ---------- Miembros ----------

export function subscribeMyMembership(gid: string, uid: string, cb: (m: Member | null) => void) {
  return onSnapshot(
    doc(db, 'groups', gid, 'members', uid),
    (s) => cb(s.exists() ? (s.data() as Member) : null),
    () => cb(null),
  );
}

export function subscribeMembers(gid: string, cb: (m: Member[]) => void) {
  return onSnapshot(
    collection(db, 'groups', gid, 'members'),
    (s) => cb(s.docs.map((d) => d.data() as Member).sort((a, b) => a.joinedAt - b.joinedAt)),
    () => cb([]),
  );
}

export async function myGroups(uid: string): Promise<{ member: Member; group: Group }[]> {
  const ms = await getDocs(query(collectionGroup(db, 'members'), where('uid', '==', uid)));
  const out = await Promise.all(
    ms.docs.map(async (d) => {
      const member = d.data() as Member;
      const g = await getDoc(doc(db, 'groups', member.groupId));
      return g.exists() ? { member, group: { id: g.id, ...g.data() } as Group } : null;
    }),
  );
  return out.filter((x): x is { member: Member; group: Group } => !!x);
}

export async function linkMeToPlayer(gid: string, uid: string, playerId: string | null) {
  await updateDoc(doc(db, 'groups', gid, 'members', uid), { playerId });
}

/** Solo el dueño: hace admin (o saca de admin) a un miembro. */
export async function setAdmin(gid: string, memberUid: string, makeAdmin: boolean) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', gid), { adminUids: makeAdmin ? arrayUnion(memberUid) : arrayRemove(memberUid) });
  batch.update(doc(db, 'groups', gid, 'members', memberUid), { role: makeAdmin ? 'admin' : 'member' });
  await batch.commit();
}

export async function removeMember(gid: string, memberUid: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', gid), { adminUids: arrayRemove(memberUid) });
  batch.delete(doc(db, 'groups', gid, 'members', memberUid));
  await batch.commit();
}

// ---------- Jugadores ----------

export function subscribePlayers(gid: string, cb: (p: Player[]) => void) {
  return onSnapshot(collection(db, 'groups', gid, 'players'), (s) =>
    cb(
      s.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Player)
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
    ),
  );
}

export async function addPlayer(gid: string, p: Omit<Player, 'id' | 'createdAt'>, email?: string) {
  const ref = doc(collection(db, 'groups', gid, 'players'));
  const batch = writeBatch(db);
  batch.set(ref, { ...p, createdAt: Date.now() });
  if (email) batch.set(doc(db, 'groups', gid, 'contacts', ref.id), { email: email.trim().toLowerCase() });
  await batch.commit();
  return ref.id;
}

export async function updatePlayer(gid: string, id: string, p: Partial<Omit<Player, 'id'>>, email?: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', gid, 'players', id), p);
  if (email !== undefined) {
    const ref = doc(db, 'groups', gid, 'contacts', id);
    if (email.trim()) batch.set(ref, { email: email.trim().toLowerCase() });
    else batch.delete(ref);
  }
  await batch.commit();
}

export async function deletePlayer(gid: string, id: string) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', gid, 'players', id));
  batch.delete(doc(db, 'groups', gid, 'contacts', id));
  await batch.commit();
}

/** Un jugador vinculado cambia su propia foto. */
export async function updateMyPhoto(gid: string, playerId: string, photoUrl: string) {
  await updateDoc(doc(db, 'groups', gid, 'players', playerId), { photoUrl });
}

/** Alta de varios jugadores de una (lista pegada). */
export async function addPlayersBulk(gid: string, names: string[], regular = true) {
  const batch = writeBatch(db);
  const now = Date.now();
  const ids: string[] = [];
  names.slice(0, 100).forEach((name, i) => {
    const ref = doc(collection(db, 'groups', gid, 'players'));
    ids.push(ref.id);
    batch.set(ref, { name: name.slice(0, 40), regular, position: '', photoUrl: '', createdAt: now + i });
  });
  await batch.commit();
  return ids;
}

export function subscribeContacts(gid: string, cb: (c: Record<string, string>) => void) {
  return onSnapshot(
    collection(db, 'groups', gid, 'contacts'),
    (s) => cb(Object.fromEntries(s.docs.map((d) => [d.id, d.data().email as string]))),
    () => cb({}),
  );
}

// ---------- Partidos ----------

export function subscribeMatches(gid: string, cb: (m: Match[]) => void) {
  return onSnapshot(collection(db, 'groups', gid, 'matches'), (s) =>
    cb(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Match)),
  );
}

export type MatchInput = Omit<Match, 'id' | 'createdAt' | 'createdBy' | 'voting'>;

export async function createMatch(gid: string, uid: string, data: MatchInput) {
  const ref = doc(collection(db, 'groups', gid, 'matches'));
  await setDoc(ref, { ...data, createdBy: uid, createdAt: Date.now() });
  return ref.id;
}

export async function updateMatch(gid: string, id: string, data: Partial<MatchInput>) {
  await updateDoc(doc(db, 'groups', gid, 'matches', id), data);
}

export async function deleteMatch(gid: string, id: string) {
  await deleteDoc(doc(db, 'groups', gid, 'matches', id));
}

/** Conteo parcial de votos (solo admins). */
export function subscribeLiveTally(gid: string, mid: string, cb: (t: Record<string, number>) => void) {
  return onSnapshot(
    doc(db, 'groups', gid, 'matches', mid, 'live', 'tally'),
    (s) => cb(s.exists() ? ((s.data().tally ?? {}) as Record<string, number>) : {}),
    () => cb({}),
  );
}

/** El admin cierra la votación a mano y define la figura. */
export async function closeVoting(gid: string, id: string, motm: string | null, publishTally?: Record<string, number>) {
  const data: Record<string, string | null | Record<string, number>> = { motm };
  if (publishTally) {
    data['voting.status'] = 'closed';
    data['voting.tally'] = publishTally;
  }
  await updateDoc(doc(db, 'groups', gid, 'matches', id), data);
}

// ---------- Votación (vía servidor) ----------

export interface VoteContext {
  groupName: string;
  date: string;
  voterId: string;
  voterName: string;
  candidates: { id: string; name: string; team: 'A' | 'B' }[];
  teams: [string, string];
  status: 'open' | 'closed';
  closesAt: number;
  myVote: string | null;
}

export const getVoteContext = (p: { groupId: string; matchId: string; token?: string }) =>
  httpsCallable<typeof p, VoteContext>(functions, 'getVoteContext')(p).then((r) => r.data);

export const castVote = (p: { groupId: string; matchId: string; token?: string; votedFor: string }) =>
  httpsCallable<typeof p, { ok: true }>(functions, 'castVote')(p).then((r) => r.data);

export const resendVoteEmails = (p: { groupId: string; matchId: string }) =>
  httpsCallable<typeof p, { sent: number }>(functions, 'startVoting')(p).then((r) => r.data);

// ---------- Plan Pro (pago simulado) ----------

// Sin servidor (plan gratis de Firebase) el Pro de prueba se guarda solo en este navegador.
const localKey = (gid: string) => `pic_demo_pro_${gid}`;
export const LOCAL_PRO_EVENT = 'pic-demo-pro';
interface LocalPro { until: number; since: number; payments: Payment[] }
function readLocalPro(gid: string): LocalPro | null {
  try { return JSON.parse(localStorage.getItem(localKey(gid)) || 'null'); } catch { return null; }
}
function writeLocalPro(gid: string, v: LocalPro | null) {
  try { v ? localStorage.setItem(localKey(gid), JSON.stringify(v)) : localStorage.removeItem(localKey(gid)); } catch { /* sin storage */ }
  window.dispatchEvent(new Event(LOCAL_PRO_EVENT));
}
export const localProUntil = (gid: string) => (SERVER ? 0 : readLocalPro(gid)?.until ?? 0);

export const simulateCheckout = async (p: { groupId: string; currency: 'ARS' | 'USD'; card: string }) => {
  if (SERVER) return httpsCallable<typeof p, { until: number; paymentId: string }>(functions, 'simulateCheckout')(p).then((r) => r.data);
  if (p.card.replace(/\D/g, '').endsWith('0002')) throw new Error('Pago rechazado (tarjeta de prueba que rechaza).');
  const now = Date.now();
  const cur = readLocalPro(p.groupId);
  const until = Math.max(now, cur?.until ?? 0) + 365 * 86400000;
  const price = PRO_PRICES[p.currency];
  const payment: Payment = { id: String(now), amount: price.amount, currency: p.currency, method: `${price.method} (simulado)`, months: 12, byUid: 'local', at: now, simulated: true };
  writeLocalPro(p.groupId, { until, since: cur?.since ?? now, payments: [payment, ...(cur?.payments ?? [])] });
  return { until, paymentId: payment.id };
};

export const simulateCancel = async (p: { groupId: string }) => {
  if (SERVER) return httpsCallable<typeof p, { ok: true }>(functions, 'simulateCancel')(p).then((r) => r.data);
  const cur = readLocalPro(p.groupId);
  writeLocalPro(p.groupId, cur ? { ...cur, until: 0 } : null);
  return { ok: true as const };
};

export function subscribePayments(gid: string, cb: (p: Payment[]) => void) {
  if (!SERVER) {
    const emit = () => cb(readLocalPro(gid)?.payments ?? []);
    emit();
    window.addEventListener(LOCAL_PRO_EVENT, emit);
    return () => window.removeEventListener(LOCAL_PRO_EVENT, emit);
  }
  return onSnapshot(
    collection(db, 'groups', gid, 'payments'),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Payment).sort((a, b) => b.at - a.at)),
    () => cb([]),
  );
}
