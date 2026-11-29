// Carga un grupo de ejemplo en los emuladores: node scripts/seed-demo.mjs
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, writeBatch } from 'firebase/firestore';

const app = initializeApp({ apiKey: 'demo', projectId: 'demo-picaditos' });
const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080);
const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: 'demo-owner', email: 'organizador@test.com', email_verified: true, name: 'Organizador Demo' }));
const user = (await signInWithCredential(auth, cred)).user;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (arr, n) => [...arr].sort(() => rnd() - 0.5).slice(0, n);

const gid = doc(collection(db, 'groups')).id;
const slug = 'demo';
let b = writeBatch(db);
b.set(doc(db, 'groups', gid), {
  name: 'Fútbol de los Martes', slug, sport: 'Fútbol 7', ownerUid: user.uid, adminUids: [user.uid],
  teams: [{ name: 'Claro', color: '#e5e7eb' }, { name: 'Oscuro', color: '#374151' }],
  points: { win: 3, draw: 2, loss: 1 },
  schedule: { days: [2], time: '23:00', timezone: 'America/Argentina/Buenos_Aires', durationMin: 60 },
  winRateMinPct: 60, remindersEnabled: true, votingEnabled: true, votingHours: 48, createdAt: Date.now(),
});
b.set(doc(db, 'slugs', slug), { groupId: gid, ownerUid: user.uid });
b.set(doc(db, 'groups', gid, 'private', 'invite'), { code: 'demo12345' });
b.set(doc(db, 'groups', gid, 'members', user.uid), { uid: user.uid, groupId: gid, role: 'owner', displayName: 'Organizador Demo', email: 'organizador@test.com', joinedAt: Date.now() });
await b.commit();
b = writeBatch(db);
const names = ['Parry', 'Tino', 'Pine', 'Galo', 'Briba', 'Mati', 'Niki', 'Cisi', 'Fede', 'Pancho', 'Disjo', 'Digi', 'Rou', 'Benito'];
const pos = ['Delantero', 'Mediocampista', 'Mediocampista', 'Arquero', 'Defensor', 'Delantero', 'Defensor', 'Mediocampista', 'Delantero', 'Arquero', 'Defensor', 'Defensor', 'Mediocampista', 'Delantero'];
const ids = names.map((n, i) => {
  const r = doc(collection(db, 'groups', gid, 'players'));
  b.set(r, { name: n, regular: true, position: pos[i], photoUrl: '', createdAt: i });
  return r.id;
});
['Lucho', 'Beto'].forEach((n, i) => {
  const r = doc(collection(db, 'groups', gid, 'players'));
  b.set(r, { name: n, regular: false, position: '', photoUrl: '', createdAt: 100 + i });
  ids.push(r.id);
});
await b.commit();

b = writeBatch(db);
const start = Date.parse('2025-09-02T12:00:00Z');
let count = 0;
for (let t = start; t < Date.parse('2026-11-25T12:00:00Z'); t += 7 * 86400000) {
  if (rnd() < 0.12) continue; // semanas sin partido
  const date = new Date(t).toISOString().slice(0, 10);
  const ten = pick(ids, 14);
  const teamA = ten.slice(0, 7), teamB = ten.slice(7);
  const goals = {};
  let sa = 0, sb = 0;
  for (const id of teamA) { const g = rnd() < 0.45 ? Math.ceil(rnd() * 3) : 0; if (g) { goals[id] = g; sa += g; } }
  for (const id of teamB) { const g = rnd() < 0.45 ? Math.ceil(rnd() * 3) : 0; if (g) { goals[id] = g; sb += g; } }
  const motm = pick([...teamA, ...teamB], 1)[0];
  const r = doc(collection(db, 'groups', gid, 'matches'));
  b.set(r, { date, teamA, teamB, scoreA: sa, scoreB: sb, goals, motm, voteRequested: false, notes: '', createdBy: user.uid, createdAt: t });
  count++;
}
await b.commit();
console.log(`Grupo demo listo: /g/${slug} (${count} partidos)`);
process.exit(0);
