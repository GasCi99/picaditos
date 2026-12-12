import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Share2, Shuffle, Sparkles, Star, Trophy, Vote } from 'lucide-react';
import { AdBanner } from '@/components/Ads';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import MatchCard from '@/components/MatchCard';
import { Avatar, Button, Card } from '@/components/ui';
import { localDateStr, nextOccurrence, zonedParts } from '@/lib/schedule';
import { monthAwards, previousMonthKey, type PlayerRow } from '@/lib/stats';
import { WEEKDAYS } from '@/lib/types';
import { monthName } from '@/lib/utils';

function Countdown({ target }: { target: Date }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = target.getTime() - now;
  if (diff <= 0) return <p className="text-2xl font-black text-primary mt-4 animate-pulse">¡Se está jugando!</p>;
  const s = Math.floor(diff / 1000);
  const parts = [
    [Math.floor(s / 86400), 'días'],
    [Math.floor((s % 86400) / 3600), 'horas'],
    [Math.floor((s % 3600) / 60), 'min'],
    [s % 60, 'seg'],
  ] as const;
  return (
    <div className="flex justify-center gap-2.5 md:gap-4 mt-4">
      {parts.map(([n, l]) => (
        <div key={l} className="w-[72px] md:w-24 py-3 bg-surface border border-white/[0.07] rounded-xl">
          <p className="text-3xl md:text-4xl font-black text-primary tabular-nums">{String(n).padStart(2, '0')}</p>
          <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{l}</p>
        </div>
      ))}
    </div>
  );
}

function AwardCard({ title, icon, row, detail, color }: { title: string; icon: React.ReactNode; row?: PlayerRow; detail: string; color: string }) {
  const { nameOf, playersById, base } = useGroup();
  return (
    <Card className="p-5">
      <p className="eyebrow flex items-center gap-2" style={{ color }}>{icon}{title}</p>
      {row ? (
        <Link to={`${base}/jugador/${row.playerId}`} className="flex items-center gap-4 mt-4">
          <Avatar name={nameOf(row.playerId)} src={playersById.get(row.playerId)?.photoUrl} size={56} className="ring-2 ring-offset-2 ring-offset-surface" />
          <div>
            <p className="text-2xl font-black tracking-tight">{nameOf(row.playerId)}</p>
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-0.5">{detail}</p>
          </div>
        </Link>
      ) : (
        <p className="text-sm text-gray-500 italic mt-4">Sin datos del mes anterior</p>
      )}
    </Card>
  );
}

export default function GroupHome() {
  const { group, matches, players, isAdmin, base, member } = useGroup();
  const next = useMemo(() => nextOccurrence(group.schedule), [group.schedule]);
  const last = matches[0];
  const today = localDateStr(new Date(), group.schedule.timezone);
  const prevKey = previousMonthKey(today);
  const awards = useMemo(() => monthAwards(matches, players, group.points, prevKey), [matches, players, group.points, prevKey]);
  const openVote = matches.find((m) => m.voting?.status === 'open');
  const canVote =
    openVote && member?.playerId && (openVote.teamA.includes(member.playerId) || openVote.teamB.includes(member.playerId));

  const share = async () => {
    const url = `${location.origin}${base}`;
    const text = `Mirá las estadísticas de ${group.name}`;
    if (navigator.share) await navigator.share({ title: group.name, text, url }).catch(() => {});
    else { await navigator.clipboard.writeText(url); toast.success('Link copiado'); }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {canVote && (
        <Link to={`${base}/votar/${openVote.id}`}>
          <Card className="p-4 flex items-center gap-3 border-accent/30 bg-accent/5 hover:bg-accent/10 transition-colors">
            <Vote className="text-accent shrink-0" />
            <p className="flex-1 text-sm"><b>Votá la figura</b> del último partido</p>
            <span className="text-accent font-bold text-sm">Votar →</span>
          </Card>
        </Link>
      )}

      {last ? (
        <MatchCard match={last} label="Último resultado" detailLink />
      ) : (
        <Card glow className="p-8 text-center">
          <div className="text-5xl">⚽</div>
          <h2 className="text-2xl font-black mt-3">Todavía no hay partidos</h2>
          <p className="text-gray-400 text-sm mt-2">
            {isAdmin ? 'Cargá el primero y la tabla se arma sola.' : 'Cuando un admin cargue el primer partido, acá vas a ver el resultado.'}
          </p>
          {isAdmin && (
            <Link to={`${base}/cargar`}><Button className="mt-5"><Plus size={16} /> Cargar partido</Button></Link>
          )}
        </Card>
      )}

      {next && (
        <section className="text-center py-4">
          <p className="eyebrow text-primary">Próximo partido</p>
          <p className="text-sm text-gray-400 mt-1">
            {WEEKDAYS[zonedParts(next, group.schedule.timezone).weekday]} {group.schedule.time} hs
          </p>
          <Countdown target={next} />
        </section>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <AwardCard title={`Figura de ${monthName(prevKey)}`} icon={<Star size={14} />} color="#f59e0b" row={awards.mvp}
          detail={awards.mvp ? `${awards.mvp.motm} ${awards.mvp.motm === 1 ? 'vez figura' : 'veces figura'}` : ''} />
        <AwardCard title={`Goleador de ${monthName(prevKey)}`} icon={<Trophy size={14} />} color="#10b981" row={awards.topScorer}
          detail={awards.topScorer ? `${awards.topScorer.goals} goles` : ''} />
      </div>

      {matches.length > 0 && (() => {
        const y = Number(today.slice(0, 4));
        const month = Number(today.slice(5, 7));
        // En diciembre y enero se destaca el resumen (del año que termina / terminó)
        const reviewYear = month === 1 ? y - 1 : y;
        const highlight = month === 12 || month === 1;
        return (
          <div className="grid sm:grid-cols-2 gap-3">
            <Link to={`${base}/resumen/${reviewYear}`}>
              <Card className={'p-4 flex items-center gap-3 h-full hover:bg-white/[0.03] transition-colors' + (highlight ? ' border-accent/30 bg-accent/5' : '')}>
                <Sparkles className="text-accent shrink-0" />
                <div className="flex-1"><p className="font-bold">Resumen {reviewYear}</p><p className="text-xs text-gray-500">Premios del año, duplas y más</p></div>
              </Card>
            </Link>
            <Link to={`${base}/equipos`}>
              <Card className="p-4 flex items-center gap-3 h-full hover:bg-white/[0.03] transition-colors">
                <Shuffle className="text-primary shrink-0" />
                <div className="flex-1"><p className="font-bold">Armar equipos</p><p className="text-xs text-gray-500">Parejos según cómo viene cada uno</p></div>
              </Card>
            </Link>
          </div>
        );
      })()}

      <AdBanner slot="inicio" />

      <div className="flex justify-center">
        <Button variant="outline" onClick={share}><Share2 size={16} /> Compartir el grupo</Button>
      </div>
    </div>
  );
}
