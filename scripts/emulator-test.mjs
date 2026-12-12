// Prueba de punta a punta contra los emuladores de Firebase.
// Uso:  firebase emulators:start --only auth,firestore,functions --project demo-picaditos
//       node scripts/emulator-test.mjs
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, writeBatch, collection,
  collectionGroup, query, where, arrayUnion,
} from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';

const PROJECT = 'demo-picaditos';
let pass = 0, fail = 0;
const ok = (name) => { pass++; console.log(`  ✔ ${name}`); };
const bad = (name, e) => { fail++; console.log(`  ✘ ${name}${e ? ` — ${e.message ?? e}` : ''}`); };
const expect = async (name, fn) => { try { await fn(); ok(name); } catch (e) { bad(name, e); } };
const denied = async (name, fn) => {
  try { await fn(); bad(name, 'se permitió y no debería'); }
  catch (e) { /permission|denied|insufficient/i.test(`${e.code} ${e.message}`) ? ok(name) : bad(name, e); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Solo se mira lo que este run escribió en el log del emulador
import { readFileSync, statSync } from 'fs';
const LOG_START = process.env.EMU_LOG ? statSync(process.env.EMU_LOG).size : 0;
const readLog = () => readFileSync(process.env.EMU_LOG).subarray(LOG_START).toString('utf8');

async function client(name, user) {
  const app = initializeApp({ apiKey: 'demo', projectId: PROJECT }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const fns = getFunctions(app);
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  let uid = null;
  if (user) {
    const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: user, email: `${user}@test.com`, email_verified: true, name: user }));
    uid = (await signInWithCredential(auth, cred)).user.uid;
  }
  return { app, db, uid, call: (fn, data) => httpsCallable(fns, fn)(data).then((r) => r.data) };
}

// Lectura privilegiada (salta las reglas) vía REST del emulador
async function adminGet(path) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer owner' } });
  return r.json();
}

async function main() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });

  const owner = await client('owner', 'owner');
  const ana = await client('ana', 'ana');       // se une y la hacen admin
  const beto = await client('beto', 'beto');    // miembro común
  const anon = await client('anon');            // sin cuenta
  const evil = await client('evil', 'evil');    // con cuenta, sin invitación

  console.log('\nGrupos');
  const gid = doc(collection(owner.db, 'groups')).id;
  const tz = 'America/Argentina/Buenos_Aires';
  const group = {
    name: 'Los Martes', slug: 'los-martes', sport: 'Fútbol', ownerUid: owner.uid, adminUids: [owner.uid],
    teams: [{ name: 'Claro', color: '#eeeeee' }, { name: 'Oscuro', color: '#222222' }],
    points: { win: 3, draw: 2, loss: 1 }, schedule: { days: [2], time: '23:00', timezone: tz, durationMin: 60 },
    winRateMinPct: 60, remindersEnabled: true, votingEnabled: true, votingHours: 48, createdAt: Date.now(),
  };
  const createBatch = (c, g, id, code = 'secreto123') => {
    const b = writeBatch(c.db);
    b.set(doc(c.db, 'groups', id), g);
    b.set(doc(c.db, 'slugs', g.slug), { groupId: id, ownerUid: c.uid });
    b.set(doc(c.db, 'groups', id, 'private', 'invite'), { code });
    b.set(doc(c.db, 'groups', id, 'members', c.uid), { uid: c.uid, groupId: id, role: 'owner', displayName: 'Dueño', email: 'owner@test.com', joinedAt: Date.now() });
    return b.commit();
  };
  await expect('el dueño crea el grupo', () => createBatch(owner, group, gid));
  await denied('nadie puede robar un link ya usado', () =>
    createBatch(evil, { ...group, ownerUid: evil.uid, adminUids: [evil.uid] }, doc(collection(evil.db, 'groups')).id));
  await denied('no se puede crear un grupo a nombre de otro', () =>
    createBatch(evil, { ...group, slug: 'otro', ownerUid: owner.uid, adminUids: [owner.uid] }, doc(collection(evil.db, 'groups')).id));
  await expect('cualquiera (sin cuenta) ve el grupo', async () => assert((await getDoc(doc(anon.db, 'groups', gid))).exists()));
  await denied('sin cuenta no se ve el código de invitación', () => getDoc(doc(anon.db, 'groups', gid, 'private', 'invite')));
  await denied('un extraño no ve el código de invitación', () => getDoc(doc(evil.db, 'groups', gid, 'private', 'invite')));

  console.log('\nInvitaciones y admins');
  const join = (c, code) => setDoc(doc(c.db, 'groups', gid, 'members', c.uid),
    { uid: c.uid, groupId: gid, role: 'member', displayName: c.uid, email: `${c.uid}@test.com`, joinedAt: Date.now(), inviteCode: code });
  await denied('no se puede unir con un código falso', () => join(evil, 'adivino'));
  await denied('no se puede unir directamente como admin', () => setDoc(doc(evil.db, 'groups', gid, 'members', evil.uid),
    { uid: evil.uid, groupId: gid, role: 'admin', displayName: 'x', email: 'x', joinedAt: 1, inviteCode: 'secreto123' }));
  await expect('Ana se une con el link', () => join(ana, 'secreto123'));
  await expect('Beto se une con el link', () => join(beto, 'secreto123'));
  await denied('Beto no puede hacerse admin solo (grupo)', () => updateDoc(doc(beto.db, 'groups', gid), { adminUids: arrayUnion(beto.uid) }));
  await denied('Beto no puede cambiarse el rol', () => updateDoc(doc(beto.db, 'groups', gid, 'members', beto.uid), { role: 'admin' }));
  await expect('el dueño hace admin a Ana', async () => {
    const b = writeBatch(owner.db);
    b.update(doc(owner.db, 'groups', gid), { adminUids: arrayUnion(ana.uid) });
    b.update(doc(owner.db, 'groups', gid, 'members', ana.uid), { role: 'admin' });
    await b.commit();
  });
  await denied('Ana (admin) no puede nombrar otros admins', () => updateDoc(doc(ana.db, 'groups', gid), { adminUids: arrayUnion(beto.uid) }));
  await denied('Ana (admin) no puede cambiarse el dueño', () => updateDoc(doc(ana.db, 'groups', gid), { ownerUid: ana.uid }));
  await expect('Ana (admin) sí cambia la configuración', () => updateDoc(doc(ana.db, 'groups', gid), { votingHours: 24 }));
  await denied('Beto no cambia la configuración', () => updateDoc(doc(beto.db, 'groups', gid), { name: 'Hackeado' }));
  await expect('“Mis grupos” encuentra el grupo de Beto', async () => {
    const s = await getDocs(query(collectionGroup(beto.db, 'members'), where('uid', '==', beto.uid)));
    assert(s.size === 1 && s.docs[0].data().groupId === gid);
  });
  await denied('sin cuenta no se ve la lista de miembros (mails)', () => getDocs(collection(anon.db, 'groups', gid, 'members')));

  console.log('\nJugadores');
  const pids = {};
  for (const n of ['Nacho', 'Pedro', 'Juan', 'Lucas', 'Beto', 'Tomi']) {
    const ref = doc(collection(owner.db, 'groups', gid, 'players'));
    pids[n] = ref.id;
    await setDoc(ref, { name: n, regular: true, position: '', photoUrl: '', createdAt: Date.now() });
  }
  ok('el dueño agrega 6 jugadores');
  await expect('Ana (admin) carga mails', async () => {
    for (const n of ['Nacho', 'Pedro', 'Juan', 'Lucas']) await setDoc(doc(ana.db, 'groups', gid, 'contacts', pids[n]), { email: `${n.toLowerCase()}@test.com` });
  });
  await denied('Beto no puede agregar jugadores', () => setDoc(doc(collection(beto.db, 'groups', gid, 'players')), { name: 'X', regular: true, createdAt: 1 }));
  await denied('Beto no ve los mails de los jugadores', () => getDocs(collection(beto.db, 'groups', gid, 'contacts')));
  await expect('Beto dice que él es el jugador "Beto"', () => updateDoc(doc(beto.db, 'groups', gid, 'members', beto.uid), { playerId: pids.Beto }));

  console.log('\nPartidos');
  const match = {
    date: '2026-11-24', teamA: [pids.Nacho, pids.Pedro, pids.Beto], teamB: [pids.Juan, pids.Lucas, pids.Tomi],
    scoreA: 5, scoreB: 3, goals: { [pids.Nacho]: 3, [pids.Pedro]: 2, [pids.Juan]: 3 }, motm: null, voteRequested: true, notes: '',
  };
  await denied('sin cuenta no se puede cargar un partido', () => setDoc(doc(collection(anon.db, 'groups', gid, 'matches')), { ...match, createdBy: 'x', createdAt: 1 }));
  await denied('Beto (miembro) no puede cargar un partido', () => setDoc(doc(collection(beto.db, 'groups', gid, 'matches')), { ...match, createdBy: beto.uid, createdAt: 1 }));
  await denied('no se puede cargar un partido con la votación ya armada', () =>
    setDoc(doc(collection(ana.db, 'groups', gid, 'matches')), { ...match, createdBy: ana.uid, createdAt: 1, voting: { status: 'closed', tally: {} } }));
  const mref = doc(collection(ana.db, 'groups', gid, 'matches'));
  await expect('Ana (admin) carga el partido', () => setDoc(mref, { ...match, createdBy: ana.uid, createdAt: Date.now() }));
  await expect('cualquiera ve el partido', async () => assert((await getDoc(doc(anon.db, 'groups', gid, 'matches', mref.id))).data().scoreA === 5));

  console.log('\nVotación de la figura');
  let m;
  for (let i = 0; i < 20; i++) { m = (await getDoc(doc(anon.db, 'groups', gid, 'matches', mref.id))).data(); if (m.voting) break; await sleep(500); }
  await expect('al cargar el partido se abre la votación', () => assert(m.voting?.status === 'open', JSON.stringify(m.voting)));
  // Nacho, Pedro, Juan, Lucas por contacto + Beto por su cuenta = 5 (Tomi no tiene mail)
  await expect('se invita a los 5 jugadores con mail', () => assert(m.voting.invited === 5, `invited=${m.voting.invited}`));
  await expect('el log muestra los mails enviados', async () => {
    const log = readLog();
    assert(/mail simulado\] Para: nacho@test.com/.test(log) && new RegExp(`mail simulado\\] Para: ${beto.uid}@test.com`).test(log), 'no se ven en el log');
  });
  const tokensDoc = await adminGet(`groups/${gid}/matches/${mref.id}/voteTokens`);
  const tokenOf = Object.fromEntries((tokensDoc.documents ?? []).map((d) => [d.fields.playerId.stringValue, d.name.split('/').pop()]));
  await denied('nadie puede leer los tokens de votación', () => getDocs(collection(owner.db, 'groups', gid, 'matches', mref.id, 'voteTokens')));

  const vote = (c, token, votedFor) => c.call('castVote', { groupId: gid, matchId: mref.id, token, votedFor });
  await expect('contexto de votación con el link del mail', async () => {
    const ctx = await anon.call('getVoteContext', { groupId: gid, matchId: mref.id, token: tokenOf[pids.Nacho] });
    assert(ctx.voterName === 'Nacho' && ctx.candidates.length === 5 && !ctx.candidates.some((x) => x.id === pids.Nacho));
  });
  await expect('Nacho no puede votarse a sí mismo', async () => {
    try { await vote(anon, tokenOf[pids.Nacho], pids.Nacho); throw new Error('se permitió'); } catch (e) { assert(/mismo/.test(e.message), e.message); }
  });
  await expect('un token falso no sirve', async () => {
    try { await vote(anon, 'falso', pids.Juan); throw new Error('se permitió'); } catch (e) { assert(/no es válido/.test(e.message), e.message); }
  });
  await expect('no se puede votar a alguien que no jugó', async () => {
    try { await vote(anon, tokenOf[pids.Pedro], 'fantasma'); throw new Error('se permitió'); } catch (e) { assert(/no jugó/.test(e.message), e.message); }
  });
  await expect('Nacho vota a Juan (link del mail, sin cuenta)', () => vote(anon, tokenOf[pids.Nacho], pids.Juan));
  await expect('Pedro vota a Nacho', () => vote(anon, tokenOf[pids.Pedro], pids.Nacho));
  await expect('Lucas vota a Juan', () => vote(anon, tokenOf[pids.Lucas], pids.Juan));
  await expect('Beto vota desde la app con su cuenta', () => vote(beto, undefined, pids.Juan));
  await expect('Beto cambia su voto (no se duplica)', () => vote(beto, undefined, pids.Nacho));
  await expect('un extraño con cuenta no puede votar', async () => {
    try { await vote(evil, undefined, pids.Juan); throw new Error('se permitió'); } catch (e) { assert(/jugador sos/.test(e.message), e.message); }
  });
  m = (await getDoc(doc(anon.db, 'groups', gid, 'matches', mref.id))).data();
  await expect('se cuentan 4 votantes', () => assert(m.voting.voters === 4, `voters=${m.voting.voters}`));
  await expect('el conteo NO es público mientras vota', () => assert(!m.voting.tally, 'tally visible'));
  await denied('Beto no ve el parcial', () => getDoc(doc(beto.db, 'groups', gid, 'matches', mref.id, 'live', 'tally')));
  await expect('Ana (admin) sí ve el parcial', async () => {
    const t = (await getDoc(doc(ana.db, 'groups', gid, 'matches', mref.id, 'live', 'tally'))).data().tally;
    assert(t[pids.Juan] === 2 && t[pids.Nacho] === 2, JSON.stringify(t));
  });
  await expect('Tomi vota a Juan (desempata)', async () => {
    // Tomi no tiene mail: se vincula como miembro (se une y elige su jugador)
    const tomi = await client('tomi', 'tomi');
    await join(tomi, 'secreto123');
    await updateDoc(doc(tomi.db, 'groups', gid, 'members', tomi.uid), { playerId: pids.Tomi });
    await vote(tomi, undefined, pids.Juan);
  });
  await expect('se cierra la votación vencida y Juan queda de figura', async () => {
    await updateDoc(doc(ana.db, 'groups', gid, 'matches', mref.id), { 'voting.closesAt': Date.now() - 1000 });
    await owner.call('runHourlyNow', {});
    const mm = (await getDoc(doc(anon.db, 'groups', gid, 'matches', mref.id))).data();
    assert(mm.voting.status === 'closed' && mm.motm === pids.Juan && mm.voting.tally[pids.Juan] === 3, JSON.stringify(mm.voting) + mm.motm);
  });
  await expect('ya no se puede votar', async () => {
    try { await vote(anon, tokenOf[pids.Lucas], pids.Nacho); throw new Error('se permitió'); } catch (e) { assert(/cerrada/.test(e.message), e.message); }
  });

  console.log('\nAnuncio de la figura por mail');
  await expect('al cerrarse la votación se avisa a todos quién fue la figura', async () => {
    let log = '';
    for (let i = 0; i < 20; i++) { log = readLog(); if (/fue la figura · Los Martes/.test(log)) break; await sleep(500); }
    const hits = log.match(/mail simulado\] Para: [^|]+\| ⭐ Juan[^|]*fue la figura/g) ?? [];
    assert(hits.length >= 5, `anuncios=${hits.length}`);
  });
  await expect('el anuncio sale una sola vez aunque se edite el partido', async () => {
    const count = () => (readLog().match(/⭐ Juan[^|]*fue la figura/g) ?? []).length;
    const before = count();
    await updateDoc(doc(ana.db, 'groups', gid, 'matches', mref.id), { notes: 'golazo de Juan' });
    await sleep(2500);
    assert(count() === before, `${before} -> ${count()}`);
    const mm = (await getDoc(doc(anon.db, 'groups', gid, 'matches', mref.id))).data();
    assert(mm.voting.announced === true, 'announced no marcado');
  });

  console.log('\nFotos de jugadores');
  const tinyPhoto = 'data:image/webp;base64,' + 'A'.repeat(2000);
  await expect('Ana (admin) sube la foto de Nacho', () => updateDoc(doc(ana.db, 'groups', gid, 'players', pids.Nacho), { photoUrl: tinyPhoto }));
  await expect('Beto cambia su propia foto', () => updateDoc(doc(beto.db, 'groups', gid, 'players', pids.Beto), { photoUrl: tinyPhoto }));
  await denied('Beto no puede cambiar la foto de otro', () => updateDoc(doc(beto.db, 'groups', gid, 'players', pids.Juan), { photoUrl: tinyPhoto }));
  await denied('Beto no puede cambiarse el nombre (solo la foto)', () => updateDoc(doc(beto.db, 'groups', gid, 'players', pids.Beto), { name: 'Messi' }));
  await denied('una foto demasiado pesada se rechaza', () => updateDoc(doc(ana.db, 'groups', gid, 'players', pids.Pedro), { photoUrl: 'x'.repeat(130000) }));
  await denied('un extraño no cambia fotos', () => updateDoc(doc(evil.db, 'groups', gid, 'players', pids.Beto), { photoUrl: tinyPhoto }));

  console.log('\nSuscripción (pago simulado)');
  await denied('nadie puede ponerse Pro escribiendo directo', () => updateDoc(doc(owner.db, 'groups', gid), { plan: { tier: 'pro', until: 9e12 } }));
  await denied('nadie puede inventar un pago', () => setDoc(doc(collection(owner.db, 'groups', gid, 'payments')), { amount: 1 }));
  await expect('Beto (miembro) no puede pagar Pro', async () => {
    try { await beto.call('simulateCheckout', { groupId: gid, currency: 'ARS', card: '4242424242424242' }); throw new Error('se permitió'); }
    catch (e) { assert(/admins/.test(e.message), e.message); }
  });
  await expect('la tarjeta de prueba …0002 se rechaza', async () => {
    try { await ana.call('simulateCheckout', { groupId: gid, currency: 'ARS', card: '4000000000000002' }); throw new Error('se permitió'); }
    catch (e) { assert(/rechazado/.test(e.message), e.message); }
  });
  await expect('Ana (admin) paga Pro con la tarjeta de prueba', () => ana.call('simulateCheckout', { groupId: gid, currency: 'ARS', period: 'year', card: '4242 4242 4242 4242' }));
  await expect('el grupo queda Pro por un año', async () => {
    const gg = (await getDoc(doc(anon.db, 'groups', gid))).data();
    const days = (gg.plan.until - Date.now()) / 86400000;
    assert(gg.plan.tier === 'pro' && gg.plan.simulated && days > 364 && days < 366, JSON.stringify(gg.plan));
  });
  await expect('el pago queda registrado y lo ven los admins', async () => {
    const ps = await getDocs(collection(ana.db, 'groups', gid, 'payments'));
    assert(ps.size === 1 && ps.docs[0].data().amount === 24990 && ps.docs[0].data().period === 'year' && /simulado/.test(ps.docs[0].data().method), JSON.stringify(ps.docs[0]?.data()));
  });
  await denied('Beto no ve los pagos', () => getDocs(collection(beto.db, 'groups', gid, 'payments')));
  await expect('pagar de nuevo extiende otro año', async () => {
    await owner.call('simulateCheckout', { groupId: gid, currency: 'USD', period: 'year', card: '4242424242424242' });
    const gg = (await getDoc(doc(anon.db, 'groups', gid))).data();
    assert((gg.plan.until - Date.now()) / 86400000 > 729, JSON.stringify(gg.plan));
  });
  await expect('Ana (admin) no puede cancelar el plan', async () => {
    try { await ana.call('simulateCancel', { groupId: gid }); throw new Error('se permitió'); } catch (e) { assert(/dueño/.test(e.message), e.message); }
  });
  await expect('el dueño cancela y vuelve a gratis', async () => {
    await owner.call('simulateCancel', { groupId: gid });
    const gg = (await getDoc(doc(anon.db, 'groups', gid))).data();
    assert(gg.plan.tier === 'free', JSON.stringify(gg.plan));
  });
  await expect('el admin sigue pudiendo editar la config sin tocar el plan', () => updateDoc(doc(ana.db, 'groups', gid), { votingHours: 48 }));

  console.log('\nSuscripción sin servidor (plan gratis de Firebase, modo prueba)');
  const simPlan = (tier) => ({ tier, period: 'month', since: Date.now(), until: Date.now() + 31 * 86400000, simulated: true });
  const simPay = (uid) => ({ amount: 2990, currency: 'ARS', method: 'Mercado Pago (simulado)', period: 'month', byUid: uid, at: Date.now(), simulated: true });
  await expect('un admin activa la suscripción simulada', () => updateDoc(doc(ana.db, 'groups', gid), { plan: simPlan('pro') }));
  await expect('y registra el pago simulado a su nombre', () => setDoc(doc(collection(ana.db, 'groups', gid, 'payments')), simPay(ana.uid)));
  await denied('no puede registrar un pago a nombre de otro', () => setDoc(doc(collection(ana.db, 'groups', gid, 'payments')), simPay(owner.uid)));
  await denied('un pago sin marcar como simulado se rechaza', () => setDoc(doc(collection(ana.db, 'groups', gid, 'payments')), { ...simPay(ana.uid), simulated: false }));
  await denied('un plan sin marcar como simulado se rechaza', () => updateDoc(doc(ana.db, 'groups', gid), { plan: { ...simPlan('pro'), simulated: false } }));
  await denied('un plan con campos de más se rechaza', () => updateDoc(doc(ana.db, 'groups', gid), { plan: { ...simPlan('pro'), hack: 1 } }));
  await denied('Beto (miembro) no puede activar la suscripción', () => updateDoc(doc(beto.db, 'groups', gid), { plan: simPlan('pro') }));
  await denied('Beto no puede registrar pagos', () => setDoc(doc(collection(beto.db, 'groups', gid, 'payments')), simPay(beto.uid)));
  await expect('se cancela volviendo a gratis', () => updateDoc(doc(owner.db, 'groups', gid), { plan: simPlan('free') }));

  console.log('\nRecordatorio a los admins');
  // Partido el martes 1/12/2026 23:00 ARG = 2/12 02:00 UTC; termina 03:00; recordatorio desde 04:00 UTC
  const after = Date.parse('2026-12-02T04:10:00Z');
  await owner.call('runHourlyNow', { now: after });
  let g = (await getDoc(doc(anon.db, 'groups', gid))).data();
  await expect('se manda el 1er recordatorio por el partido del 1/12', () => assert(g.reminder?.date === '2026-12-01' && g.reminder.count === 1, JSON.stringify(g.reminder)));
  await owner.call('runHourlyNow', { now: after + 3600_000 });
  g = (await getDoc(doc(anon.db, 'groups', gid))).data();
  await expect('una hora después no se repite', () => assert(g.reminder.count === 1));
  await denied('un admin no puede tocar el estado del recordatorio', () => updateDoc(doc(ana.db, 'groups', gid), { reminder: { date: 'x', count: 9 } }));
  await expect('si el partido ya está cargado, no se manda', async () => {
    await setDoc(doc(collection(ana.db, 'groups', gid, 'matches')), { ...match, date: '2026-12-01', voteRequested: false, createdBy: ana.uid, createdAt: Date.now() });
    await owner.call('runHourlyNow', { now: after + 26 * 3600_000 });
    const gg = (await getDoc(doc(anon.db, 'groups', gid))).data();
    assert(gg.reminder.count === 1, JSON.stringify(gg.reminder));
  });

  console.log('\nSalir y borrar');
  await denied('el dueño no puede “irse” y dejar el grupo sin dueño', () => deleteDoc(doc(owner.db, 'groups', gid, 'members', owner.uid)));
  await expect('Beto se va del grupo', () => deleteDoc(doc(beto.db, 'groups', gid, 'members', beto.uid)));
  await denied('Ana (admin) no puede borrar el grupo', () => deleteDoc(doc(ana.db, 'groups', gid)));
  await denied('Ana (admin) no puede borrar el link del grupo', () => deleteDoc(doc(ana.db, 'slugs', 'los-martes')));

  console.log(`\n${pass} OK, ${fail} con error`);
  await Promise.all([owner, ana, beto, anon, evil].map((c) => deleteApp(c.app)));
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
