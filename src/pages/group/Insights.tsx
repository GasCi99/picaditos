import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Shield, Swords, Target, TrendingUp, Trophy, Users, Zap } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { Avatar, Card, Empty } from '@/components/ui';
import { bestDuos, groupRecords, headToHeadPlayers, pairStats, topRivalries, winPct, worstDuos, type Record3 } from '@/lib/crossStats';
import type { Match } from '@/lib/types';
import { cn, formatMatchDate } from '@/lib/utils';

const recText = (r: Record3) => `${r.w}G ${r.d}E ${r.l}P`;

function PlayerChip({ id, size = 28 }: { id: string; size?: number }) {
  const { nameOf, playersById, base } = useGroup();
  return (
    <Link to={`${base}/jugador/${id}`} className="flex items-center gap-2 min-w-0 hover:text-primary">
      <Avatar name={nameOf(id)} src={playersById.get(id)?.photoUrl} size={size} />
      <span className="font-semibold truncate">{nameOf(id)}</span>
    </Link>
  );
}

function RecordCard({ icon, title, children, sub }: { icon: React.ReactNode; title: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 flex items-center gap-1.5">{icon}{title}</p>
      <div className="mt-3">{children}</div>
      {sub && <p className="text-xs text-gray-500 mt-1.5">{sub}</p>}
    </Card>
  );
}

export function Records({ matches }: { matches: Match[] }) {
  const { players, group, nameOf, base } = useGroup();
  const r = useMemo(() => groupRecords(matches, players.map((p) => p.id)), [matches, players]);
  const [ta, tb] = group.teams;
  if (!matches.length) return <Empty title="Sin partidos en este período" />;
  const score = (m: Match) => `${ta.name} ${m.scoreA} - ${m.scoreB} ${tb.name}`;

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {r.bestIndividual && (
        <RecordCard icon={<Target size={12} />} title="Más goles en un partido"
          sub={<Link to={`${base}/partido/${r.bestIndividual.match.id}`} className="hover:text-primary">{formatMatchDate(r.bestIndividual.match.date, { year: true })}</Link>}>
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.bestIndividual.pid} /><span className="text-2xl font-black text-primary">{r.bestIndividual.goals}</span></div>
        </RecordCard>
      )}
      {r.longestWinStreak && (
        <RecordCard icon={<Flame size={12} />} title="Racha de victorias" sub="partidos ganados seguidos">
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.longestWinStreak.pid} /><span className="text-2xl font-black text-primary">{r.longestWinStreak.n}</span></div>
        </RecordCard>
      )}
      {r.longestUnbeaten && (
        <RecordCard icon={<Shield size={12} />} title="Invicto más largo" sub="partidos seguidos sin perder">
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.longestUnbeaten.pid} /><span className="text-2xl font-black text-primary">{r.longestUnbeaten.n}</span></div>
        </RecordCard>
      )}
      {r.longestAttendance && (
        <RecordCard icon={<Zap size={12} />} title="Nunca falta" sub="partidos seguidos presente">
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.longestAttendance.pid} /><span className="text-2xl font-black text-primary">{r.longestAttendance.n}</span></div>
        </RecordCard>
      )}
      {r.bestAttendancePct && (
        <RecordCard icon={<Users size={12} />} title="Mejor presentismo" sub={`${r.bestAttendancePct.pj} de ${matches.length} partidos`}>
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.bestAttendancePct.pid} /><span className="text-2xl font-black text-primary">{Math.round(r.bestAttendancePct.pct * 100)}%</span></div>
        </RecordCard>
      )}
      {r.mostHatTricks && (
        <RecordCard icon={<Trophy size={12} />} title="Más hat-tricks" sub="partidos con 3 goles o más">
          <div className="flex items-center justify-between gap-2"><PlayerChip id={r.mostHatTricks.pid} /><span className="text-2xl font-black text-primary">{r.mostHatTricks.n}</span></div>
        </RecordCard>
      )}
      {r.biggestWin && (
        <RecordCard icon={<TrendingUp size={12} />} title="Mayor goleada"
          sub={<Link to={`${base}/partido/${r.biggestWin.match.id}`} className="hover:text-primary">{formatMatchDate(r.biggestWin.match.date, { year: true })} · figura: {r.biggestWin.match.motm ? nameOf(r.biggestWin.match.motm) : '—'}</Link>}>
          <p className="text-lg font-black">{score(r.biggestWin.match)}</p>
        </RecordCard>
      )}
      {r.mostGoalsMatch && (
        <RecordCard icon={<Zap size={12} />} title="Partido con más goles"
          sub={<Link to={`${base}/partido/${r.mostGoalsMatch.match.id}`} className="hover:text-primary">{formatMatchDate(r.mostGoalsMatch.match.date, { year: true })} · {r.mostGoalsMatch.total} goles</Link>}>
          <p className="text-lg font-black">{score(r.mostGoalsMatch.match)}</p>
        </RecordCard>
      )}
    </div>
  );
}

export function Duos({ matches }: { matches: Match[] }) {
  const pairs = useMemo(() => pairStats(matches), [matches]);
  const min = Math.max(3, Math.round(matches.length * 0.12));
  const best = bestDuos(pairs, min, 8);
  const worst = worstDuos(pairs, min, 5);
  const rivals = topRivalries(pairs, 8);
  if (!matches.length) return <Empty title="Sin partidos en este período" />;

  const DuoRow = ({ a, b, rec, i }: { a: string; b: string; rec: Record3; i: number }) => (
    <li className="flex items-center gap-3 py-2.5">
      <span className="w-5 text-gray-600 font-black text-sm">{i + 1}</span>
      <div className="flex-1 min-w-0 grid grid-cols-2 gap-2 text-sm"><PlayerChip id={a} size={24} /><PlayerChip id={b} size={24} /></div>
      <div className="text-right shrink-0">
        <p className="font-black text-primary tabular-nums">{Math.round(winPct(rec) * 100)}%</p>
        <p className="text-[10px] text-gray-500 tabular-nums">{recText(rec)}</p>
      </div>
    </li>
  );

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <p className="eyebrow text-primary flex items-center gap-2"><Users size={14} /> Duplas que más ganan juntas</p>
        <p className="text-xs text-gray-500 mt-1">Con al menos {min} partidos en el mismo equipo.</p>
        {best.length ? <ul className="divide-y divide-white/5 mt-2">{best.map((d, i) => <DuoRow key={d.a + d.b} {...d} i={i} />)}</ul>
          : <p className="text-sm text-gray-500 mt-3">Todavía no hay duplas con {min} partidos juntos.</p>}
      </Card>
      {worst.length > 0 && (
        <Card className="p-5">
          <p className="eyebrow text-red-400 flex items-center gap-2">💀 Duplas malditas</p>
          <p className="text-xs text-gray-500 mt-1">Cuando juegan juntos, pierden. Mejor separarlos.</p>
          <ul className="divide-y divide-white/5 mt-2">{worst.map((d, i) => <DuoRow key={d.a + d.b} {...d} i={i} />)}</ul>
        </Card>
      )}
      <Card className="p-5">
        <p className="eyebrow text-accent flex items-center gap-2"><Swords size={14} /> Clásicos del grupo</p>
        <p className="text-xs text-gray-500 mt-1">Los que más veces se enfrentaron.</p>
        <ul className="divide-y divide-white/5 mt-2">
          {rivals.map((p) => (
            <li key={p.a + p.b} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 text-sm">
              <PlayerChip id={p.a} size={24} />
              <span className="font-black tabular-nums text-center whitespace-nowrap">
                <span className={cn(p.against.w > p.against.l && 'text-primary')}>{p.against.w}</span>
                <span className="text-gray-600 mx-1.5">-{p.against.d}-</span>
                <span className={cn(p.against.l > p.against.w && 'text-primary')}>{p.against.l}</span>
              </span>
              <div className="justify-self-end"><PlayerChip id={p.b} size={24} /></div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function Versus({ matches }: { matches: Match[] }) {
  const { players, nameOf, playersById, base, group } = useGroup();
  const byPj = useMemo(() => {
    const count = new Map<string, number>();
    matches.forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => count.set(id, (count.get(id) || 0) + 1)));
    return [...players].filter((p) => count.get(p.id)).sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0));
  }, [matches, players]);
  const [a, setA] = useState(byPj[0]?.id ?? '');
  const [b, setB] = useState(byPj[1]?.id ?? '');
  const h = useMemo(() => (a && b && a !== b ? headToHeadPlayers(matches, a, b) : null), [matches, a, b]);
  if (byPj.length < 2) return <Empty title="Hacen falta más partidos para comparar" />;

  const Select = ({ v, set }: { v: string; set: (x: string) => void }) => (
    <select className="field font-bold" value={v} onChange={(e) => set(e.target.value)}>
      {byPj.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );

  return (
    <div className="space-y-4">
      <Card className="p-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Select v={a} set={setA} />
        <span className="font-black text-gray-500">VS</span>
        <Select v={b} set={setB} />
      </Card>
      {h && (
        <>
          <Card glow className="p-6">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex flex-col items-center gap-2 text-center"><Avatar name={nameOf(a)} src={playersById.get(a)?.photoUrl} size={64} /><p className="font-black">{nameOf(a)}</p></div>
              <p className="eyebrow text-gray-500">Enfrentados</p>
              <div className="flex flex-col items-center gap-2 text-center"><Avatar name={nameOf(b)} src={playersById.get(b)?.photoUrl} size={64} /><p className="font-black">{nameOf(b)}</p></div>
            </div>
            <div className="grid grid-cols-3 text-center mt-4">
              <p className={cn('text-4xl font-black tabular-nums', h.against.w > h.against.l && 'text-primary')}>{h.against.w}</p>
              <p className="text-2xl font-black text-gray-500 tabular-nums self-center">{h.against.d}</p>
              <p className={cn('text-4xl font-black tabular-nums', h.against.l > h.against.w && 'text-primary')}>{h.against.l}</p>
            </div>
            <div className="grid grid-cols-3 text-center text-[10px] uppercase tracking-widest text-gray-500 font-bold">
              <span>Ganó {nameOf(a)}</span><span>Empates</span><span>Ganó {nameOf(b)}</span>
            </div>
            <p className="text-center text-sm text-gray-400 mt-5">
              {h.against.pj === 0 ? 'Nunca jugaron en contra.' : h.against.w === h.against.l ? 'Paridad total.' :
                `${nameOf(h.against.w > h.against.l ? a : b)} domina el cruce.`}
            </p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Card className="p-4 text-center">
              <p className="eyebrow text-gray-500">Juntos</p>
              <p className="text-2xl font-black mt-1 tabular-nums">{h.together.pj ? `${Math.round(winPct(h.together) * 100)}%` : '—'}</p>
              <p className="text-xs text-gray-500">{h.together.pj} partidos · {recText(h.together)}</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="eyebrow text-gray-500">Goles</p>
              <p className="text-2xl font-black mt-1 tabular-nums">{h.goalsA} <span className="text-gray-600">-</span> {h.goalsB}</p>
              <p className="text-xs text-gray-500">en partidos que jugaron los dos</p>
            </Card>
          </div>
          {h.matches.length > 0 && (
            <Card className="p-5">
              <p className="eyebrow text-gray-500 mb-2">Partidos que jugaron los dos</p>
              <ul className="divide-y divide-white/5 text-sm">
                {h.matches.slice(0, 15).map(({ match: m, same, outcomeA }) => (
                  <li key={m.id}>
                    <Link to={`${base}/partido/${m.id}`} className="flex items-center gap-3 py-2 hover:text-white">
                      <span className="w-[4.5rem] sm:w-28 shrink-0 text-gray-400 whitespace-nowrap text-xs sm:text-sm">{formatMatchDate(m.date).replace(/ de /, ' ').replace(/^(\d+ \w{3})\w*/, '$1')}</span>
                      <span className={cn('text-[10px] font-black uppercase rounded px-1.5 py-0.5 whitespace-nowrap shrink-0', same ? 'bg-primary/10 text-primary' : 'bg-accent/10 text-accent')}>{same ? 'Juntos' : 'Rivales'}</span>
                      <span className="flex-1 text-right font-bold tabular-nums">{m.scoreA}-{m.scoreB}</span>
                      <span className="w-24 sm:w-28 shrink-0 text-right text-xs text-gray-400 truncate">
                        {same ? (outcomeA === 'W' ? 'Ganaron' : outcomeA === 'D' ? 'Empataron' : 'Perdieron') : outcomeA === 'D' ? 'Empate' : `Ganó ${nameOf(outcomeA === 'W' ? a : b)}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-[11px] text-gray-600 text-center">{group.teams[0].name} / {group.teams[1].name} no importa acá: cuenta si estaban del mismo lado o enfrentados.</p>
        </>
      )}
    </div>
  );
}
