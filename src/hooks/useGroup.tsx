import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LOCAL_PRO_EVENT, localProUntil, findGroupIdBySlug, subscribeGroup, subscribeMatches, subscribeMyMembership, subscribePlayers } from '@/services/db';
import { useAuth } from '@/services/auth';
import type { Group, Match, Member, Player } from '@/lib/types';
import { sortMatchesDesc } from '@/lib/stats';
import { isPro } from '@/lib/plans';

interface GroupCtx {
  group: Group;
  players: Player[];
  playersById: Map<string, Player>;
  matches: Match[]; // del más nuevo al más viejo
  member: Member | null;
  isAdmin: boolean;
  isOwner: boolean;
  /** Plan Pro vigente (sin anuncios, resumen del año, exportar) */
  pro: boolean;
  base: string; // "/g/<slug>"
  nameOf: (id: string) => string;
}

const Ctx = createContext<GroupCtx | null>(null);

type State =
  | { status: 'loading' }
  | { status: 'notfound' }
  | { status: 'error'; message: string }
  | { status: 'ready' };

export function GroupProvider({ slug, children, fallback }: { slug: string; children: ReactNode; fallback: (s: State) => ReactNode }) {
  const { user } = useAuth();
  const [gid, setGid] = useState<string | null>(null);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [rawGroup, setGroup] = useState<Group | null>(null);
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [member, setMember] = useState<Member | null>(null);

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    setGid(null); setGroup(null); setPlayers(null); setMatches(null);
    findGroupIdBySlug(slug)
      .then((id) => {
        if (!alive) return;
        if (!id) setState({ status: 'notfound' });
        else setGid(id);
      })
      .catch((e) => alive && setState({ status: 'error', message: String(e?.message || e) }));
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    if (!gid) return;
    const u1 = subscribeGroup(gid, (g) => (g ? setGroup(g) : setState({ status: 'notfound' })), (e) => setState({ status: 'error', message: e.message }));
    const u2 = subscribePlayers(gid, setPlayers);
    const u3 = subscribeMatches(gid, (m) => setMatches(sortMatchesDesc(m)));
    return () => { u1(); u2(); u3(); };
  }, [gid]);

  useEffect(() => {
    if (!gid || !user) { setMember(null); return; }
    return subscribeMyMembership(gid, user.uid, setMember);
  }, [gid, user]);

  // Sin servidor, el Pro de prueba vive en este navegador (ver services/db.ts)
  const [localTick, setLocalTick] = useState(0);
  useEffect(() => {
    const on = () => setLocalTick((t) => t + 1);
    window.addEventListener(LOCAL_PRO_EVENT, on);
    return () => window.removeEventListener(LOCAL_PRO_EVENT, on);
  }, []);

  const value = useMemo<GroupCtx | null>(() => {
    if (!rawGroup || !players || !matches) return null;
    let group = rawGroup;
    const localUntil = localProUntil(group.id);
    if (localUntil) group = { ...group, plan: { tier: localUntil > Date.now() ? 'pro' : 'free', until: localUntil, since: group.plan?.since ?? Date.now(), simulated: true } };
    const playersById = new Map(players.map((p) => [p.id, p]));
    const isAdmin = !!user && group.adminUids.includes(user.uid);
    return {
      group, players, playersById, matches, member,
      isAdmin,
      isOwner: !!user && group.ownerUid === user.uid,
      pro: isPro(group),
      base: `/g/${group.slug}`,
      nameOf: (id) => playersById.get(id)?.name ?? 'Jugador borrado',
    };
  }, [rawGroup, players, matches, member, user, localTick]);

  if (state.status !== 'loading' && state.status !== 'ready') return <>{fallback(state)}</>;
  if (!value) return <>{fallback({ status: 'loading' })}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGroup() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGroup fuera de GroupProvider');
  return c;
}
