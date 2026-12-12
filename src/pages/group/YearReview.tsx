import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, Lock, Share2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { Avatar, Button, Card, Empty } from '@/components/ui';
import { computeTable, leaders, pct } from '@/lib/stats';
import { bestDuos, groupRecords, pairStats, playerInsights, topRivalries, winPct } from '@/lib/crossStats';
import { canvasToBlob, drawYearCard, shareImage } from '@/lib/shareCard';
import { cn, errorMessage, formatMatchDate } from '@/lib/utils';

function Award({ label, pid, value, big }: { label: string; pid?: string; value: string; big?: boolean }) {
  const { nameOf, playersById, base } = useGroup();
  if (!pid) return null;
  return (
    <Card className={cn('p-4 flex items-center gap-3', big && 'sm:col-span-2 p-6 bg-gradient-to-br from-accent/15 to-transparent border-accent/30')}>
      <Avatar name={nameOf(pid)} src={playersById.get(pid)?.photoUrl} size={big ? 72 : 44} />
      <div className="flex-1 min-w-0">
        <p className={cn('text-[10px] font-black uppercase tracking-widest', big ? 'text-accent' : 'text-gray-500')}>{label}</p>
        <Link to={`${base}/jugador/${pid}`} className={cn('font-black block truncate hover:text-primary', big ? 'text-3xl' : 'text-lg')}>{nameOf(pid)}</Link>
      </div>
      <p className={cn('font-black tabular-nums', big ? 'text-3xl text-accent' : 'text-xl text-primary')}>{value}</p>
    </Card>
  );
}

export default function YearReview() {
  const { year: yearParam = '' } = useParams();
  const year = Number(yearParam) || new Date().getFullYear();
  const { group, matches, players, nameOf, playersById, base, pro, isAdmin } = useGroup();
  const ms = useMemo(() => matches.filter((m) => m.date.startsWith(String(year))), [matches, year]);
  const rows = useMemo(() => computeTable(ms, players, group.points), [ms, players, group.points]);
  const lead = leaders(rows, ms.length, group.winRateMinPct);
  const rec = useMemo(() => groupRecords(ms, players.map((p) => p.id)), [ms, players]);
  const pairs = useMemo(() => pairStats(ms), [ms]);
  const duo = bestDuos(pairs, Math.max(3, Math.round(ms.length * 0.12)), 1)[0];
  const rivalry = topRivalries(pairs, 1)[0];
  const [pick, setPick] = useState(rows[0]?.playerId ?? '');
  const mine = rows.find((r) => r.playerId === pick);
  const myIns = useMemo(() => (pick ? playerInsights(ms, pick) : null), [ms, pick]);
  const [sharing, setSharing] = useState(false);

  if (!ms.length) return <Empty title={`No hay partidos en ${year}`}><Link to={base} className="text-primary">Volver</Link></Empty>;
  const goals = ms.reduce((a, m) => a + m.scoreA + m.scoreB, 0);
  const champion = rows[0];

  const share = async () => {
    setSharing(true);
    try {
      const awards = [
        champion && { label: 'Campeón', name: nameOf(champion.playerId), value: `${champion.points} pts` },
        lead.topScorer && { label: 'Goleador', name: nameOf(lead.topScorer.playerId), value: `${lead.topScorer.goals}` },
        lead.mostMotm && { label: 'Más veces figura', name: nameOf(lead.mostMotm.playerId), value: `${lead.mostMotm.motm}` },
        lead.bestWinRate && { label: 'Mejor % victorias', name: nameOf(lead.bestWinRate.playerId), value: pct(lead.bestWinRate.winRate) },
        rec.bestAttendancePct && { label: 'Nunca faltó', name: nameOf(rec.bestAttendancePct.pid), value: `${Math.round(rec.bestAttendancePct.pct * 100)}%` },
        duo && { label: 'Dupla del año', name: `${nameOf(duo.a)} + ${nameOf(duo.b)}`, value: `${Math.round(winPct(duo.rec) * 100)}%` },
      ].filter(Boolean) as { label: string; name: string; value: string }[];
      const blob = await canvasToBlob(drawYearCard({ groupName: group.name, year, matches: ms.length, goals, awards }));
      const r = await shareImage(blob, `${group.slug}-resumen-${year}.png`, `Resumen ${year} de ${group.name} ⚽`);
      if (r === 'downloaded') toast.success('Imagen descargada');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="text-center py-6">
        <p className="eyebrow text-accent flex items-center justify-center gap-2"><Sparkles size={14} /> Resumen del año</p>
        <h1 className="text-5xl md:text-6xl font-black tracking-tight mt-2">{year}</h1>
        <p className="text-gray-400 mt-2">{group.name}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[['Partidos', ms.length], ['Goles', goals], ['Goles x partido', (goals / ms.length).toFixed(1).replace('.', ',')]].map(([l, v]) => (
          <Card key={l} className="p-4 text-center">
            <p className="text-3xl font-black tabular-nums">{v}</p>
            <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{l}</p>
          </Card>
        ))}
      </div>

      {champion && <Award big label={year < new Date().getFullYear() ? 'Campeón' : 'Puntero'} pid={champion.playerId} value={`${champion.points} pts`} />}

      <div className="relative">
        <div className={cn('space-y-5', !pro && 'blur-md pointer-events-none select-none')} aria-hidden={!pro}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Award label="Goleador" pid={lead.topScorer?.playerId} value={`${lead.topScorer?.goals ?? ''} ⚽`} />
            <Award label="Más veces figura" pid={lead.mostMotm?.playerId} value={`${lead.mostMotm?.motm ?? ''} ⭐`} />
            <Award label="Mejor % de victorias" pid={lead.bestWinRate?.playerId} value={lead.bestWinRate ? pct(lead.bestWinRate.winRate) : ''} />
            <Award label="Nunca faltó" pid={rec.bestAttendancePct?.pid} value={rec.bestAttendancePct ? `${Math.round(rec.bestAttendancePct.pct * 100)}%` : ''} />
            <Award label="Racha más larga" pid={rec.longestWinStreak?.pid} value={rec.longestWinStreak ? `${rec.longestWinStreak.n} G` : ''} />
            <Award label="Partido soñado" pid={rec.bestIndividual?.pid} value={rec.bestIndividual ? `${rec.bestIndividual.goals} goles` : ''} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {duo && (
              <Card className="p-5">
                <p className="eyebrow text-primary">Dupla del año</p>
                <p className="text-xl font-black mt-2">{nameOf(duo.a)} + {nameOf(duo.b)}</p>
                <p className="text-sm text-gray-400">{Math.round(winPct(duo.rec) * 100)}% ganado · {duo.rec.pj} partidos juntos</p>
              </Card>
            )}
            {rivalry && (
              <Card className="p-5">
                <p className="eyebrow text-accent">El clásico</p>
                <p className="text-xl font-black mt-2">{nameOf(rivalry.a)} vs {nameOf(rivalry.b)}</p>
                <p className="text-sm text-gray-400">{rivalry.against.w}-{rivalry.against.d}-{rivalry.against.l} en {rivalry.against.pj} cruces</p>
              </Card>
            )}
          </div>

          {rec.biggestWin && (
            <Card className="p-5">
              <p className="eyebrow text-gray-500">La paliza del año</p>
              <Link to={`${base}/partido/${rec.biggestWin.match.id}`} className="block mt-2 hover:text-primary">
                <p className="text-2xl font-black">{group.teams[0].name} {rec.biggestWin.match.scoreA} - {rec.biggestWin.match.scoreB} {group.teams[1].name}</p>
                <p className="text-sm text-gray-400">{formatMatchDate(rec.biggestWin.match.date, { weekday: true })}</p>
              </Link>
            </Card>
          )}

          <Card className="p-5">
            <p className="eyebrow text-gray-500 mb-3">Tu año</p>
            <select className="field font-bold" value={pick} onChange={(e) => setPick(e.target.value)}>
              {rows.map((r) => <option key={r.playerId} value={r.playerId}>{nameOf(r.playerId)}</option>)}
            </select>
            {mine && myIns && (
              <div className="mt-4 flex flex-col sm:flex-row gap-5 items-center">
                <Avatar name={nameOf(pick)} src={playersById.get(pick)?.photoUrl} size={88} />
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm flex-1">
                  <p className="text-gray-400">Puesto: <b className="text-white">{rows.indexOf(mine) + 1}° de {rows.length}</b></p>
                  <p className="text-gray-400">Partidos: <b className="text-white">{mine.pj}</b></p>
                  <p className="text-gray-400">Goles: <b className="text-white">{mine.goals}</b></p>
                  <p className="text-gray-400">Figura: <b className="text-white">{mine.motm} veces</b></p>
                  <p className="text-gray-400">Ganó el <b className="text-white">{pct(mine.winRate)}</b></p>
                  <p className="text-gray-400">Presentismo: <b className="text-white">{Math.round(myIns.attendancePct * 100)}%</b></p>
                  {myIns.bestPartner && <p className="text-gray-400 col-span-2">Socio ideal: <b className="text-white">{nameOf(myIns.bestPartner.partner)}</b></p>}
                  {myIns.nemesis && <p className="text-gray-400 col-span-2">Su verdugo: <b className="text-white">{nameOf(myIns.nemesis.rival)}</b></p>}
                </div>
              </div>
            )}
          </Card>

          <Button className="w-full" onClick={share} loading={sharing}><Share2 size={16} /> Compartir el resumen</Button>
        </div>

        {!pro && (
          <div className="absolute inset-0 flex items-start justify-center pt-16">
            <Card glow className="p-6 max-w-sm text-center mx-4">
              <Lock className="mx-auto text-accent" size={28} />
              <p className="font-black text-xl mt-3">El resumen completo es Pro</p>
              <p className="text-sm text-gray-400 mt-2">Premios del año, dupla, clásico, el año de cada jugador y la imagen para compartir.</p>
              {isAdmin ? (
                <Link to={`${base}/pro`}><Button className="w-full mt-4"><Crown size={16} /> Ver Pro</Button></Link>
              ) : (
                <p className="text-xs text-gray-500 mt-4">Pedile a un admin del grupo que lo active.</p>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
