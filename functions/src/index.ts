import { randomBytes } from 'crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { reminderDue } from '../../src/lib/schedule';
import type { Group, Match, Member } from '../../src/lib/types';
import { reminderEmail, resultEmail, sendMail, voteEmail, type MailConfig } from './mail';
import { METHOD, PERIOD_DAYS, PRICES, type Currency, type Period } from '../../src/lib/plans';

initializeApp();
const db = getFirestore();

// Configuración (se pide al hacer deploy):
const APP_URL = defineString('APP_URL', { description: 'URL pública de la app, p. ej. https://picaditos.web.app' });
const SMTP_HOST = defineString('SMTP_HOST', { default: 'smtp.gmail.com' });
const SMTP_PORT = defineString('SMTP_PORT', { default: '465' });
const SMTP_FROM = defineString('SMTP_FROM', { default: '' });
const SMTP_USER = defineSecret('SMTP_USER');
const SMTP_PASS = defineSecret('SMTP_PASS');
const secrets = [SMTP_USER, SMTP_PASS];

const mailCfg = (): MailConfig => ({
  host: SMTP_HOST.value(),
  port: Number(SMTP_PORT.value()) || 465,
  user: safe(() => SMTP_USER.value()),
  pass: safe(() => SMTP_PASS.value()),
  from: SMTP_FROM.value(),
});
function safe(f: () => string) {
  try { return f() || ''; } catch { return ''; }
}
const appUrl = () => APP_URL.value().replace(/\/+$/, '');

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const dateLabel = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
};

const groupRef = (gid: string) => db.doc(`groups/${gid}`);
const matchRef = (gid: string, mid: string) => db.doc(`groups/${gid}/matches/${mid}`);

async function loadGroup(gid: string): Promise<Group> {
  const s = await groupRef(gid).get();
  if (!s.exists) throw new HttpsError('not-found', 'El grupo no existe.');
  return { id: s.id, ...s.data() } as Group;
}

async function loadMatch(gid: string, mid: string): Promise<Match> {
  const s = await matchRef(gid, mid).get();
  if (!s.exists) throw new HttpsError('not-found', 'El partido no existe.');
  return { id: s.id, ...s.data() } as Match;
}

/** Mail de cada jugador del partido: el que cargó el admin, o el de su cuenta si se vinculó. */
async function emailsForPlayers(gid: string, playerIds: string[]): Promise<Map<string, string>> {
  const [contacts, members] = await Promise.all([
    db.collection(`groups/${gid}/contacts`).get(),
    db.collection(`groups/${gid}/members`).get(),
  ]);
  const out = new Map<string, string>();
  members.forEach((d) => {
    const m = d.data() as Member;
    if (m.playerId && m.email && playerIds.includes(m.playerId)) out.set(m.playerId, m.email);
  });
  contacts.forEach((d) => {
    if (playerIds.includes(d.id) && d.data().email) out.set(d.id, d.data().email);
  });
  return out;
}

async function playerNames(gid: string): Promise<Map<string, string>> {
  const s = await db.collection(`groups/${gid}/players`).get();
  return new Map(s.docs.map((d) => [d.id, (d.data().name as string) || '?']));
}

// ------------------------------------------------------------------
// Votación de la figura
// ------------------------------------------------------------------

/**
 * Abre la votación (si no estaba abierta) y manda el link a cada jugador con mail
 * que todavía no votó. Devuelve cuántos mails salieron.
 */
async function sendVoteInvites(group: Group, match: Match): Promise<number> {
  const players = [...new Set([...match.teamA, ...match.teamB])];
  const [emails, names, tokensSnap, votesSnap] = await Promise.all([
    emailsForPlayers(group.id, players),
    playerNames(group.id),
    matchRef(group.id, match.id).collection('voteTokens').get(),
    matchRef(group.id, match.id).collection('votes').get(),
  ]);
  const voted = new Set(votesSnap.docs.map((d) => d.id));
  const tokenOf = new Map<string, string>();
  tokensSnap.forEach((d) => tokenOf.set(d.data().playerId, d.id));

  const batch = db.batch();
  if (!match.voting) {
    batch.update(matchRef(group.id, match.id), {
      voting: {
        status: 'open',
        closesAt: Date.now() + (group.votingHours || 48) * 3600_000,
        voters: 0,
        invited: emails.size,
      },
    });
  } else {
    batch.update(matchRef(group.id, match.id), { 'voting.invited': Math.max(match.voting.invited, emails.size) });
  }
  const toSend: { pid: string; email: string; token: string }[] = [];
  for (const [pid, email] of emails) {
    if (voted.has(pid)) continue;
    let token = tokenOf.get(pid);
    if (!token) {
      token = randomBytes(18).toString('base64url');
      batch.set(matchRef(group.id, match.id).collection('voteTokens').doc(token), { playerId: pid, createdAt: Date.now() });
    }
    toSend.push({ pid, email, token });
  }
  await batch.commit();

  let sent = 0;
  const cfg = mailCfg();
  for (const { pid, email, token } of toSend) {
    const { subject, html } = voteEmail({
      voterName: names.get(pid) ?? '',
      groupName: group.name,
      dateLabel: dateLabel(match.date),
      link: `${appUrl()}/g/${group.slug}/votar/${match.id}?t=${token}`,
      hours: group.votingHours || 48,
    });
    if (await sendMail(cfg, email, subject, html)) sent++;
  }
  logger.info(`Votación ${group.slug}/${match.id}: ${sent} mails enviados`);
  return sent;
}

export const onMatchCreated = onDocumentCreated(
  { document: 'groups/{gid}/matches/{mid}', secrets },
  async (event) => {
    const data = event.data?.data() as Omit<Match, 'id'> | undefined;
    if (!data?.voteRequested) return;
    const group = await loadGroup(event.params.gid);
    if (!group.votingEnabled) return;
    await sendVoteInvites(group, { id: event.params.mid, ...data });
  },
);

/** Admin: abre la votación o reenvía el mail a los que no votaron. */
export const startVoting = onCall({ secrets }, async (req: CallableRequest<{ groupId: string; matchId: string }>) => {
  const { groupId, matchId } = req.data ?? ({} as never);
  if (!req.auth) throw new HttpsError('unauthenticated', 'Tenés que iniciar sesión.');
  const group = await loadGroup(groupId);
  if (!group.adminUids.includes(req.auth.uid)) throw new HttpsError('permission-denied', 'Solo los admins.');
  const match = await loadMatch(groupId, matchId);
  if (match.voting?.status === 'closed') throw new HttpsError('failed-precondition', 'La votación ya cerró.');
  return { sent: await sendVoteInvites(group, match) };
});

/** Identifica a quién vota: por el token del mail o por su cuenta vinculada a un jugador. */
async function resolveVoter(groupId: string, matchId: string, token: string | undefined, uid: string | undefined) {
  if (token) {
    if (typeof token !== 'string' || token.length > 64) throw new HttpsError('invalid-argument', 'Link inválido.');
    const t = await matchRef(groupId, matchId).collection('voteTokens').doc(token).get();
    if (!t.exists) throw new HttpsError('permission-denied', 'El link de votación no es válido.');
    return t.data()!.playerId as string;
  }
  if (!uid) throw new HttpsError('unauthenticated', 'Entrá con tu cuenta o usá el link del mail.');
  const m = await db.doc(`groups/${groupId}/members/${uid}`).get();
  const pid = m.exists ? (m.data()!.playerId as string | undefined) : undefined;
  if (!pid) throw new HttpsError('permission-denied', 'Primero indicá cuál jugador sos (en la pestaña Grupo).');
  return pid;
}

type VoteReq = { groupId: string; matchId: string; token?: string; votedFor?: string };

export const getVoteContext = onCall(async (req: CallableRequest<VoteReq>) => {
  const { groupId, matchId, token } = req.data ?? ({} as never);
  const [group, match] = await Promise.all([loadGroup(groupId), loadMatch(groupId, matchId)]);
  const voterId = await resolveVoter(groupId, matchId, token, req.auth?.uid);
  const inA = match.teamA.includes(voterId);
  if (!inA && !match.teamB.includes(voterId)) throw new HttpsError('permission-denied', 'No jugaste este partido, así que no podés votar.');
  if (!match.voting) throw new HttpsError('failed-precondition', 'Este partido no tiene votación.');
  const names = await playerNames(groupId);
  const myVote = await matchRef(groupId, matchId).collection('votes').doc(voterId).get();
  return {
    groupName: group.name,
    date: match.date,
    voterId,
    voterName: names.get(voterId) ?? '',
    teams: [group.teams[0].name, group.teams[1].name],
    candidates: [
      ...match.teamA.map((id) => ({ id, name: names.get(id) ?? '?', team: 'A' })),
      ...match.teamB.map((id) => ({ id, name: names.get(id) ?? '?', team: 'B' })),
    ].filter((c) => c.id !== voterId),
    status: match.voting.status === 'open' && match.voting.closesAt > Date.now() ? 'open' : 'closed',
    closesAt: match.voting.closesAt,
    myVote: myVote.exists ? (myVote.data()!.votedFor as string) : null,
  };
});

export const castVote = onCall(async (req: CallableRequest<VoteReq>) => {
  const { groupId, matchId, token, votedFor } = req.data ?? ({} as never);
  if (typeof votedFor !== 'string') throw new HttpsError('invalid-argument', 'Falta a quién votás.');
  const voterId = await resolveVoter(groupId, matchId, token, req.auth?.uid);
  const mref = matchRef(groupId, matchId);

  await db.runTransaction(async (tx) => {
    const ms = await tx.get(mref);
    if (!ms.exists) throw new HttpsError('not-found', 'El partido no existe.');
    const match = ms.data() as Match;
    const players = [...match.teamA, ...match.teamB];
    if (!match.voting || match.voting.status !== 'open' || match.voting.closesAt <= Date.now())
      throw new HttpsError('failed-precondition', 'La votación está cerrada.');
    if (!players.includes(voterId)) throw new HttpsError('permission-denied', 'No jugaste este partido.');
    if (!players.includes(votedFor)) throw new HttpsError('invalid-argument', 'Ese jugador no jugó este partido.');
    if (votedFor === voterId) throw new HttpsError('invalid-argument', 'No podés votarte a vos mismo.');

    const votes = await tx.get(mref.collection('votes'));
    const all = new Map(votes.docs.map((d) => [d.id, d.data().votedFor as string]));
    all.set(voterId, votedFor);
    const tally: Record<string, number> = {};
    for (const v of all.values()) tally[v] = (tally[v] ?? 0) + 1;

    tx.set(mref.collection('votes').doc(voterId), { votedFor, at: Date.now() });
    tx.set(mref.collection('live').doc('tally'), { tally });
    tx.update(mref, { 'voting.voters': all.size });
  });
  return { ok: true };
});

/** Cierra votaciones vencidas: figura = el más votado; si hay empate, decide un admin. */
async function closeExpiredVotes() {
  const open = await db.collectionGroup('matches').where('voting.status', '==', 'open').where('voting.closesAt', '<=', Date.now()).get();
  for (const doc of open.docs) {
    const gid = doc.ref.parent.parent!.id;
    const match = { id: doc.id, ...doc.data() } as Match;
    const live = await doc.ref.collection('live').doc('tally').get();
    const tally = (live.data()?.tally ?? {}) as Record<string, number>;
    const max = Math.max(0, ...Object.values(tally));
    const top = Object.keys(tally).filter((k) => tally[k] === max && max > 0);
    const winner = top.length === 1 ? top[0] : null;
    await doc.ref.update({
      'voting.status': 'closed',
      'voting.tally': tally,
      'voting.tied': top.length > 1 ? top : FieldValue.delete(),
      // Si un admin ya eligió la figura a mano, se respeta
      ...(match.motm ? {} : { motm: winner }),
    });
    logger.info(`Votación cerrada ${gid}/${doc.id}: ${winner ?? 'empate/sin votos'}`);

    if (!winner && !match.motm) {
      try {
        const group = await loadGroup(gid);
        await mailAdmins(group, resultEmail({
          groupName: group.name, dateLabel: dateLabel(match.date), winner: null,
          link: `${appUrl()}/g/${group.slug}/partido/${match.id}`,
        }));
      } catch (e) {
        logger.error('No se pudo avisar el empate', e);
      }
    }
  }
}

// ------------------------------------------------------------------
// Recordatorio a los admins para cargar el partido
// ------------------------------------------------------------------

async function admins(group: Group): Promise<Member[]> {
  const s = await db.collection(`groups/${group.id}/members`).where('role', 'in', ['owner', 'admin']).get();
  return s.docs.map((d) => d.data() as Member).filter((m) => m.email && group.adminUids.includes(m.uid));
}

async function mailAdmins(group: Group, mail: { subject: string; html: string }) {
  const cfg = mailCfg();
  for (const a of await admins(group)) await sendMail(cfg, a.email, mail.subject, mail.html);
}

async function sendReminders(now: Date) {
  const groups = await db.collection('groups').where('remindersEnabled', '==', true).get();
  for (const doc of groups.docs) {
    const group = { id: doc.id, ...doc.data() } as Group;
    try {
      const due = reminderDue(group.schedule, now, group.reminder, () => false);
      if (!due) continue;
      const existing = await doc.ref.collection('matches').where('date', '==', due.date).limit(1).get();
      if (!existing.empty) continue; // ya se cargó

      // Primero se marca (así un reintento no manda el mail dos veces)
      await doc.ref.update({ reminder: { date: due.date, count: due.count } });
      const list = await admins(group);
      const cfg = mailCfg();
      for (const a of list) {
        const { subject, html } = reminderEmail({
          name: a.displayName.split(' ')[0],
          groupName: group.name,
          dateLabel: dateLabel(due.date),
          link: `${appUrl()}/g/${group.slug}/cargar`,
          second: due.count > 1,
        });
        await sendMail(cfg, a.email, subject, html);
      }
      logger.info(`Recordatorio ${due.count} a ${list.length} admins de ${group.slug} (${due.date})`);
    } catch (e) {
      logger.error(`Error con recordatorio de ${group.slug}`, e);
    }
  }
}

export const hourly = onSchedule({ schedule: 'every 60 minutes', secrets, timeoutSeconds: 300 }, async () => {
  await closeExpiredVotes();
  await sendReminders(new Date());
});

// Solo en el emulador: corre la tarea horaria a demanda, para probar.
if (process.env.FUNCTIONS_EMULATOR === 'true') {
  exports.runHourlyNow = onCall(async (req: CallableRequest<{ now?: number }>) => {
    await closeExpiredVotes();
    await sendReminders(new Date(req.data?.now ?? Date.now()));
    return { ok: true };
  });
}

// ------------------------------------------------------------------
// Anuncio de la figura por mail a todo el partido
// ------------------------------------------------------------------

/** Cuando un partido queda con figura (por votación o elegida por un admin), se avisa por mail una sola vez. */
export const onMatchUpdated = onDocumentUpdated(
  { document: 'groups/{gid}/matches/{mid}', secrets },
  async (event) => {
    const before = event.data?.before.data() as Match | undefined;
    const after = event.data?.after.data() as Match | undefined;
    if (!before || !after) return;
    if (!after.motm || before.motm === after.motm) return;
    if (!after.voting || after.voting.status !== 'closed' || after.voting.announced) return;
    const ref = event.data!.after.ref;
    // Marca primero para no mandar dos veces si la función se reintenta
    const claimed = await db.runTransaction(async (tx) => {
      const cur = (await tx.get(ref)).data() as Match;
      if (cur.voting?.announced) return false;
      tx.update(ref, { 'voting.announced': true });
      return true;
    });
    if (!claimed) return;
    const gid = event.params.gid;
    const group = await loadGroup(gid);
    const players = [...new Set([...after.teamA, ...after.teamB])];
    const [emails, names] = await Promise.all([emailsForPlayers(gid, players), playerNames(gid)]);
    const winner = names.get(after.motm) ?? '';
    const votes = after.voting.tally?.[after.motm];
    const { subject, html } = resultEmail({
      groupName: group.name,
      dateLabel: dateLabel(after.date),
      winner: votes ? `${winner} (${votes} ${votes === 1 ? 'voto' : 'votos'})` : winner,
      link: `${appUrl()}/g/${group.slug}/partido/${event.params.mid}`,
    });
    const cfg = mailCfg();
    let sent = 0;
    for (const email of emails.values()) if (await sendMail(cfg, email, subject, html)) sent++;
    logger.info(`Figura anunciada ${group.slug}/${event.params.mid}: ${winner} (${sent} mails)`);
  },
);

// ------------------------------------------------------------------
// Plan Pro — PAGO SIMULADO
// Cuando se conecte Mercado Pago / Stripe, esto se reemplaza por el webhook del
// proveedor, que escribe exactamente lo mismo (plan + registro del pago).
// ------------------------------------------------------------------

export const simulateCheckout = onCall(async (req: CallableRequest<{ groupId: string; currency?: Currency; period?: Period; card?: string }>) => {
  const { groupId, card = '' } = req.data ?? ({} as never);
  const currency: Currency = req.data?.currency === 'USD' ? 'USD' : 'ARS';
  const period: Period = req.data?.period === 'year' ? 'year' : 'month';
  if (!req.auth) throw new HttpsError('unauthenticated', 'Tenés que iniciar sesión.');
  const group = await loadGroup(groupId);
  if (!group.adminUids.includes(req.auth.uid)) throw new HttpsError('permission-denied', 'Solo los admins pueden suscribir al grupo.');
  // Tarjeta de prueba que "rechaza" el pago, para probar ese caso
  if (card.replace(/\D/g, '').endsWith('0002')) throw new HttpsError('failed-precondition', 'Pago rechazado (tarjeta de prueba que rechaza).');
  const price = PRICES[period][currency];
  const now = Date.now();
  const from = group.plan?.tier === 'pro' && group.plan.until > now ? group.plan.until : now;
  const until = from + PERIOD_DAYS[period] * 86400_000;
  const payRef = groupRef(groupId).collection('payments').doc();
  const batch = db.batch();
  batch.set(payRef, {
    amount: price.amount, currency, method: `${METHOD[currency]} (simulado)`, period,
    byUid: req.auth.uid, at: now, simulated: true,
  });
  batch.update(groupRef(groupId), { plan: { tier: 'pro', period, since: group.plan?.since ?? now, until, simulated: true } });
  await batch.commit();
  logger.info(`Pro simulado activado: ${group.slug} hasta ${new Date(until).toISOString()}`);
  return { until, paymentId: payRef.id };
});

export const simulateCancel = onCall(async (req: CallableRequest<{ groupId: string }>) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Tenés que iniciar sesión.');
  const group = await loadGroup(req.data?.groupId);
  if (group.ownerUid !== req.auth.uid) throw new HttpsError('permission-denied', 'Solo el dueño puede cancelar el plan.');
  await groupRef(group.id).update({ plan: { tier: 'free', since: Date.now(), until: 0, simulated: true } });
  return { ok: true };
});
